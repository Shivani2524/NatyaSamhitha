"""
Community Discussions and Chat Router for Natya Samhita.
Implements all core community, post, replies, stars, search, and chat features.
"""

from fastapi import APIRouter, HTTPException, Depends, Request, Query
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
import structlog

from app.services.database import execute_query
from app.core.auth import get_current_user

logger = structlog.get_logger("community")

router = APIRouter()

# --- OPTIONAL AUTH DEPENDENCY ---
async def get_optional_current_user(request: Request) -> Optional[dict]:
    """Helper to extract user if token exists, otherwise return None without raising error."""
    try:
        return await get_current_user(request)
    except Exception:
        return None

# --- REQUEST SCHEMAS ---
class PostCreate(BaseModel):
    channel_id: str
    title: str = Field(..., min_length=3, max_length=150)
    content: str = Field(..., min_length=10)
    media_urls: Optional[List[str]] = []
    hashtags: Optional[List[str]] = []
    custom_channel_name: Optional[str] = None

class PostEdit(BaseModel):
    title: Optional[str] = None
    content: Optional[str] = None
    media_urls: Optional[List[str]] = None
    hashtags: Optional[List[str]] = None

class ReplyCreate(BaseModel):
    content: str = Field(..., min_length=2)
    parent_reply_id: Optional[str] = None

class ReplyEdit(BaseModel):
    content: str = Field(..., min_length=2)

class ProfileUpdate(BaseModel):
    username: Optional[str] = Field(None, min_length=3, max_length=30)
    display_name: Optional[str] = Field(None, min_length=2, max_length=50)
    avatar_url: Optional[str] = None

class ChatMessageCreate(BaseModel):
    message: str = Field(..., min_length=1)

class GuruApplicationCreate(BaseModel):
    academy_reg: str = Field(..., min_length=1, max_length=200)

# --- SYNC PROFILE HELPER ---
def ensure_community_profile(user_data: dict) -> dict:
    """Helper to ensure a user has a community profile in community_profiles table."""
    user_id = user_data.get("id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid user session")

    user_metadata = user_data.get("user_metadata", {})
    meta_display_name = user_metadata.get("display_name")
    meta_avatar_url = user_metadata.get("avatar_url")

    # Fetch existing profile
    profiles = execute_query(
        "SELECT * FROM community_profiles WHERE id = %s",
        (user_id,)
    )
    if profiles:
        profile = profiles[0]
        updated_display_name = meta_display_name if meta_display_name else profile.get("display_name")
        db_avatar = profile.get("avatar_url")
        if db_avatar and db_avatar.startswith("data:image/") and (not meta_avatar_url or not meta_avatar_url.startswith("data:image/")):
            updated_avatar_url = db_avatar
        else:
            updated_avatar_url = meta_avatar_url if meta_avatar_url else db_avatar
        
        if (updated_display_name != profile.get("display_name")) or (updated_avatar_url != db_avatar):
            execute_query(
                """
                UPDATE community_profiles
                SET display_name = %s, avatar_url = %s
                WHERE id = %s
                """,
                (updated_display_name, updated_avatar_url, user_id),
                fetch=False
            )
            profile = execute_query(
                "SELECT * FROM community_profiles WHERE id = %s",
                (user_id,)
            )[0]
        return profile

    # Otherwise, auto-create a profile
    email = user_data.get("email", "").lower()
    meta_username = user_metadata.get("username")
    if meta_username:
        username = meta_username.lower()
        # Clean username (keep alpha-numeric, underscores, and hyphens)
        username = "".join(c for c in username if c.isalnum() or c in ["_", "-"]).lower()
        if not username:
            username = f"dancer_{str(user_id)[:8]}"
        
        # Check uniqueness for explicitly provided username - do not auto-suffix
        check = execute_query(
            "SELECT 1 FROM community_profiles WHERE username = %s AND id != %s",
            (username, user_id)
        )
        if check:
            raise HTTPException(status_code=400, detail="Username is already taken")
    else:
        username = email.split("@")[0] if email else f"dancer_{str(user_id)[:8]}"
        # Clean username (keep alpha-numeric, underscores, and hyphens)
        username = "".join(c for c in username if c.isalnum() or c in ["_", "-"]).lower()
        if not username:
            username = f"dancer_{str(user_id)[:8]}"

        # Deduplicate username for auto-generated cases
        base_username = username
        attempts = 0
        while True:
            check = execute_query(
                "SELECT 1 FROM community_profiles WHERE username = %s AND id != %s",
                (username, user_id)
            )
            if not check:
                break
            attempts += 1
            if attempts < 5:
                username = f"{base_username}_{str(uuid.uuid4())[:4]}".lower()
            else:
                username = f"{base_username}_{str(uuid.uuid4())[:8]}".lower()
                break


    display_name = meta_display_name if meta_display_name else username.replace("_", " ").title()
    avatar_url = meta_avatar_url if meta_avatar_url else f"https://api.dicebear.com/7.x/adventurer/svg?seed={username}"
    role = user_data.get("app_metadata", {}).get("role")
    if not role:
        role = user_data.get("user_metadata", {}).get("role")
    
    if role not in ["expert", "moderator", "member", "guru", "learner"]:
        role = "learner"

    logger.info("creating_community_profile", user_id=user_id, username=username)
    execute_query(
        """
        INSERT INTO community_profiles (id, username, display_name, avatar_url, role)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (user_id, username, display_name, avatar_url, role),
        fetch=False
    )

    return {
        "id": user_id,
        "username": username,
        "display_name": display_name,
        "avatar_url": avatar_url,
        "role": role
    }


# ==============================================================================
# 1. CHANNELS
# ==============================================================================
@router.get("/channels", response_model=List[Dict[str, Any]])
async def get_channels():
    """Retrieve all available discussion channels/categories."""
    channels = execute_query(
        "SELECT id, name, description, created_at FROM community_channels ORDER BY name ASC"
    )
    return channels or []


# ==============================================================================
# 2. PROFILE SYNC / UPDATE / CHECK
# ==============================================================================
@router.get("/username/check")
async def check_username_availability(username: str = Query(..., min_length=3, max_length=30)):
    """Check if a username is already taken (case-insensitive)."""
    cleaned = "".join(c for c in username if c.isalnum() or c in ("_", "-")).lower()
    if not cleaned or len(cleaned) < 3:
        return {"available": False}
    check = execute_query(
        "SELECT 1 FROM community_profiles WHERE LOWER(username) = %s",
        (cleaned,)
    )
    return {"available": not bool(check)}
@router.get("/profile/sync")
async def sync_profile(current_user: dict = Depends(get_current_user)):
    """Sync/retrieve the authenticated user's community profile."""
    profile = ensure_community_profile(current_user)
    return {"status": "success", "profile": profile}

@router.put("/profile/update")
async def update_profile(
    data: ProfileUpdate,
    current_user: dict = Depends(get_current_user)
):
    """Update user's community profile details (display name, avatar). Username is immutable."""
    user_id = current_user.get("id")
    profile = ensure_community_profile(current_user)

    update_data = data.dict(exclude_unset=True)

    # Username is IMMUTABLE once created - silently strip it from any update payload
    if "username" in update_data:
        update_data.pop("username")

    if not update_data:
        return {"status": "success", "profile": profile}

    set_clause = []
    params = []
    for key, value in update_data.items():
        set_clause.append(f"{key} = %s")
        params.append(value)

    params.append(user_id)
    query = f"""
        UPDATE community_profiles
        SET {', '.join(set_clause)}
        WHERE id = %s
    """
    execute_query(query, tuple(params), fetch=False)

    updated = execute_query("SELECT * FROM community_profiles WHERE id = %s", (user_id,))
    return {"status": "success", "profile": updated[0]}


# ==============================================================================
# 3. COMMUNITY POSTS (CREATE, READ, UPDATE, DELETE)
# ==============================================================================
@router.get("/posts")
async def get_posts(
    channel_id: Optional[str] = None,
    filter_type: str = Query("latest", enum=["latest", "trending", "most_starred", "most_answered", "saved", "unresolved"]),
    search: Optional[str] = None,
    current_user: Optional[dict] = Depends(get_optional_current_user)
):
    """
    Fetch community posts with full filters, category tags, search, and user star state.
    """
    user_id = current_user.get("id") if current_user else None

    # Base query combining post, author profile, and channel
    query_str = """
        SELECT 
            p.id, p.channel_id, p.title, p.content, p.media_urls, p.hashtags, 
            p.stars_count, p.replies_count, p.best_answer_id, p.created_at, p.updated_at,
            u.username, u.display_name, u.avatar_url, u.role as user_role,
            c.name as channel_name,
            EXISTS(
                SELECT 1 FROM community_post_stars 
                WHERE user_id = %s AND post_id = p.id
            ) as is_starred
        FROM community_posts p
        JOIN community_profiles u ON p.user_id = u.id
        JOIN community_channels c ON p.channel_id = c.id
        WHERE 1=1
    """
    params = [user_id]

    # Apply Channel Filter
    if channel_id:
        query_str += " AND p.channel_id = %s"
        params.append(channel_id)

    # Apply Search Filter
    if search:
        query_str += " AND (p.title ILIKE %s OR p.content ILIKE %s OR %s = ANY(p.hashtags))"
        search_param = f"%{search}%"
        params.extend([search_param, search_param, search.lower()])

    # Apply Saved / Starred Filter (Requires logged-in user)
    if filter_type == "saved":
        if not user_id:
            raise HTTPException(status_code=401, detail="Must be logged in to view saved posts")
        query_str += """
            AND EXISTS (
                SELECT 1 FROM community_post_stars 
                WHERE user_id = %s AND post_id = p.id
            )
        """
        params.append(user_id)

    # Apply Unresolved Filter
    if filter_type == "unresolved":
        query_str += " AND p.best_answer_id IS NULL"

    # Apply Sorting/Filtering based on filter_type
    if filter_type == "latest" or filter_type == "unresolved":
        query_str += " ORDER BY p.created_at DESC"
    elif filter_type == "trending":
        # Sort by comments count + star count weighted, then by age
        query_str += " ORDER BY (p.stars_count * 2 + p.replies_count) DESC, p.created_at DESC"
    elif filter_type == "most_starred":
        query_str += " ORDER BY p.stars_count DESC, p.created_at DESC"
    elif filter_type == "most_answered":
        query_str += " ORDER BY p.replies_count DESC, p.created_at DESC"
    else:
        query_str += " ORDER BY p.created_at DESC"

    posts = execute_query(query_str, tuple(params))
    return posts or []


@router.get("/posts/{post_id}")
async def get_post_detail(
    post_id: str,
    current_user: Optional[dict] = Depends(get_optional_current_user)
):
    """
    Fetch a detailed view of a single post, including threaded replies.
    """
    user_id = current_user.get("id") if current_user else None

    # Fetch main post details
    post_res = execute_query(
        """
        SELECT 
            p.id, p.channel_id, p.title, p.content, p.media_urls, p.hashtags, 
            p.stars_count, p.replies_count, p.best_answer_id, p.created_at, p.updated_at,
            u.id as user_id, u.username, u.display_name, u.avatar_url, u.role as user_role,
            c.name as channel_name,
            EXISTS(
                SELECT 1 FROM community_post_stars 
                WHERE user_id = %s AND post_id = p.id
            ) as is_starred
        FROM community_posts p
        JOIN community_profiles u ON p.user_id = u.id
        JOIN community_channels c ON p.channel_id = c.id
        WHERE p.id = %s
        """,
        (user_id, post_id)
    )

    if not post_res:
        raise HTTPException(status_code=404, detail="Post not found")

    post = post_res[0]

    # Fetch replies for this post
    replies_res = execute_query(
        """
        SELECT 
            r.id, r.post_id, r.parent_reply_id, r.content, r.stars_count, r.is_best, r.created_at, r.updated_at,
            u.id as user_id, u.username, u.display_name, u.avatar_url, u.role as user_role,
            EXISTS(
                SELECT 1 FROM community_reply_stars 
                WHERE user_id = %s AND reply_id = r.id
            ) as is_starred
        FROM community_replies r
        JOIN community_profiles u ON r.user_id = u.id
        WHERE r.post_id = %s
        ORDER BY r.is_best DESC, r.stars_count DESC, r.created_at ASC
        """,
        (user_id, post_id)
    )

    # Reconstruct threaded hierarchy (Reddit style)
    replies = replies_res or []
    replies_map = {str(r["id"]): {**r, "replies": []} for r in replies}
    root_replies = []

    for r_id, reply_data in replies_map.items():
        parent_id = reply_data.get("parent_reply_id")
        if parent_id and str(parent_id) in replies_map:
            replies_map[str(parent_id)]["replies"].append(reply_data)
        else:
            root_replies.append(reply_data)

    post["replies"] = root_replies
    return post


@router.post("/posts")
async def create_post(
    data: PostCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create a new community post. Auto-creates profile if needed."""
    profile = ensure_community_profile(current_user)
    user_id = profile["id"]

    channel_id = data.channel_id
    if channel_id == "other" and data.custom_channel_name:
        # Create a clean ID from custom_channel_name
        clean_id = "".join(c for c in data.custom_channel_name.lower() if c.isalnum() or c in "-_ ").strip().replace(" ", "-")
        if not clean_id:
            clean_id = "custom-domain"
        # Check if already exists
        channel = execute_query("SELECT id FROM community_channels WHERE id = %s", (clean_id,))
        if not channel:
            # Insert new channel
            execute_query(
                "INSERT INTO community_channels (id, name, description) VALUES (%s, %s, %s)",
                (clean_id, data.custom_channel_name.strip(), f"Custom category: {data.custom_channel_name}"),
                fetch=False
            )
        channel_id = clean_id

    # Verify channel exists
    channel = execute_query("SELECT 1 FROM community_channels WHERE id = %s", (channel_id,))
    if not channel:
        raise HTTPException(status_code=404, detail="Selected channel/category does not exist")

    # Clean hashtags
    clean_hashtags = [h.strip().lower().replace("#", "") for h in data.hashtags if h.strip()]

    # Insert post
    res = execute_query(
        """
        INSERT INTO community_posts (channel_id, user_id, title, content, media_urls, hashtags)
        VALUES (%s, %s, %s, %s, %s, %s)
        RETURNING id
        """,
        (channel_id, user_id, data.title, data.content, data.media_urls, clean_hashtags)
    )

    if not res:
        raise HTTPException(status_code=500, detail="Failed to create post")

    return {"status": "success", "post_id": str(res[0]["id"])}


@router.put("/posts/{post_id}")
async def edit_post(
    post_id: str,
    data: PostEdit,
    current_user: dict = Depends(get_current_user)
):
    """Edit an existing post. Only creator can edit."""
    user_id = current_user.get("id")
    
    # Check post ownership
    post = execute_query("SELECT user_id FROM community_posts WHERE id = %s", (post_id,))
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    
    if str(post[0]["user_id"]) != str(user_id):
        raise HTTPException(status_code=403, detail="Not authorized to edit this post")

    # Build update dynamic query
    updates = []
    params = []
    
    if data.title is not None:
        updates.append("title = %s")
        params.append(data.title)
    if data.content is not None:
        updates.append("content = %s")
        params.append(data.content)
    if data.media_urls is not None:
        updates.append("media_urls = %s")
        params.append(data.media_urls)
    if data.hashtags is not None:
        clean_hashtags = [h.strip().lower().replace("#", "") for h in data.hashtags if h.strip()]
        updates.append("hashtags = %s")
        params.append(clean_hashtags)

    if not updates:
        raise HTTPException(status_code=400, detail="No changes provided")

    updates.append("updated_at = now()")
    params.append(post_id)

    query_str = f"UPDATE community_posts SET {', '.join(updates)} WHERE id = %s"
    execute_query(query_str, tuple(params), fetch=False)

    return {"status": "success", "message": "Post updated successfully"}


@router.delete("/posts/{post_id}")
async def delete_post(
    post_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Delete a post. Creator or administrators can delete."""
    user_id = current_user.get("id")
    
    post = execute_query(
        "SELECT user_id, channel_id FROM community_posts WHERE id = %s",
        (post_id,)
    )
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    user_role = current_user.get("app_metadata", {}).get("role", "member")
    
    if str(post[0]["user_id"]) != str(user_id) and user_role not in ["admin", "super_admin", "moderator"]:
        raise HTTPException(status_code=403, detail="Not authorized to delete this post")

    execute_query("DELETE FROM community_posts WHERE id = %s", (post_id,), fetch=False)
    return {"status": "success", "message": "Post deleted successfully"}


# ==============================================================================
# 4. REPLIES AND THREADED DISCUSSION (CREATE, EDIT, DELETE)
# ==============================================================================
@router.post("/posts/{post_id}/replies")
async def create_reply(
    post_id: str,
    data: ReplyCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create a reply to a post. Supports nested replies."""
    profile = ensure_community_profile(current_user)
    user_id = profile["id"]

    # Verify post exists
    post = execute_query("SELECT user_id, title FROM community_posts WHERE id = %s", (post_id,))
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    # If nested reply, verify parent exists
    parent_reply_user_id = None
    if data.parent_reply_id:
        parent = execute_query(
            "SELECT user_id FROM community_replies WHERE id = %s AND post_id = %s",
            (data.parent_reply_id, post_id)
        )
        if not parent:
            raise HTTPException(status_code=404, detail="Parent reply not found under this post")
        parent_reply_user_id = parent[0]["user_id"]

    # Create reply
    reply_res = execute_query(
        """
        INSERT INTO community_replies (post_id, user_id, parent_reply_id, content)
        VALUES (%s, %s, %s, %s)
        RETURNING id
        """,
        (post_id, user_id, data.parent_reply_id, data.content)
    )

    if not reply_res:
        raise HTTPException(status_code=500, detail="Failed to create reply")

    reply_id = reply_res[0]["id"]

    # Increment replies count
    execute_query(
        "UPDATE community_posts SET replies_count = replies_count + 1 WHERE id = %s",
        (post_id,),
        fetch=False
    )

    # --- NOTIFICATION TRIGGERS ---
    # Trigger 1: Notify post owner (unless replying to own post)
    post_owner_id = post[0]["user_id"]
    if str(post_owner_id) != str(user_id):
        execute_query(
            """
            INSERT INTO community_notifications (user_id, title, content, link)
            VALUES (%s, %s, %s, %s)
            """,
            (
                post_owner_id,
                "New Reply on Your Post",
                f"{profile['display_name']} replied: '{data.content[:40]}...'",
                f"/community/post/{post_id}"
            ),
            fetch=False
        )

    # Trigger 2: Notify parent reply owner (if nested and different from post owner)
    if parent_reply_user_id and str(parent_reply_user_id) != str(user_id) and str(parent_reply_user_id) != str(post_owner_id):
        execute_query(
            """
            INSERT INTO community_notifications (user_id, title, content, link)
            VALUES (%s, %s, %s, %s)
            """,
            (
                parent_reply_user_id,
                "New Reply to Your Comment",
                f"{profile['display_name']} replied: '{data.content[:40]}...'",
                f"/community/post/{post_id}"
            ),
            fetch=False
        )

    return {"status": "success", "reply_id": str(reply_id)}


@router.put("/replies/{reply_id}")
async def edit_reply(
    reply_id: str,
    data: ReplyEdit,
    current_user: dict = Depends(get_current_user)
):
    """Edit an existing reply. Creator only."""
    user_id = current_user.get("id")

    # Check ownership
    reply = execute_query("SELECT user_id FROM community_replies WHERE id = %s", (reply_id,))
    if not reply:
        raise HTTPException(status_code=404, detail="Reply not found")

    if str(reply[0]["user_id"]) != str(user_id):
        raise HTTPException(status_code=403, detail="Not authorized to edit this reply")

    execute_query(
        "UPDATE community_replies SET content = %s, updated_at = now() WHERE id = %s",
        (data.content, reply_id),
        fetch=False
    )

    return {"status": "success", "message": "Reply updated successfully"}


@router.delete("/replies/{reply_id}")
async def delete_reply(
    reply_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Delete a reply. Creator or admin only."""
    user_id = current_user.get("id")

    reply = execute_query(
        "SELECT user_id, post_id FROM community_replies WHERE id = %s",
        (reply_id,)
    )
    if not reply:
        raise HTTPException(status_code=404, detail="Reply not found")

    user_role = current_user.get("app_metadata", {}).get("role", "member")

    if str(reply[0]["user_id"]) != str(user_id) and user_role not in ["admin", "super_admin", "moderator"]:
        raise HTTPException(status_code=403, detail="Not authorized to delete this reply")

    # Delete reply
    post_id = reply[0]["post_id"]
    execute_query("DELETE FROM community_replies WHERE id = %s", (reply_id,), fetch=False)

    # Decrement replies count
    execute_query(
        "UPDATE community_posts SET replies_count = GREATEST(0, replies_count - 1) WHERE id = %s",
        (post_id,),
        fetch=False
    )

    return {"status": "success", "message": "Reply deleted successfully"}


# ==============================================================================
# 5. STARS / SAVES (POSTS AND REPLIES)
# ==============================================================================
@router.post("/posts/{post_id}/star")
async def star_post(
    post_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Toggle star/save state on a post. Increments star count and saves to bookmarks."""
    profile = ensure_community_profile(current_user)
    user_id = profile["id"]

    # Verify post
    post = execute_query("SELECT stars_count FROM community_posts WHERE id = %s", (post_id,))
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    # Check if already starred
    starred = execute_query(
        "SELECT 1 FROM community_post_stars WHERE user_id = %s AND post_id = %s",
        (user_id, post_id)
    )

    if starred:
        # Unstar
        execute_query(
            "DELETE FROM community_post_stars WHERE user_id = %s AND post_id = %s",
            (user_id, post_id),
            fetch=False
        )
        execute_query(
            "UPDATE community_posts SET stars_count = GREATEST(0, stars_count - 1) WHERE id = %s",
            (post_id,),
            fetch=False
        )
        starred_now = False
    else:
        # Star
        execute_query(
            "INSERT INTO community_post_stars (user_id, post_id) VALUES (%s, %s)",
            (user_id, post_id),
            fetch=False
        )
        execute_query(
            "UPDATE community_posts SET stars_count = stars_count + 1 WHERE id = %s",
            (post_id,),
            fetch=False
        )
        starred_now = True

    # Get updated stars count
    new_count = execute_query("SELECT stars_count FROM community_posts WHERE id = %s", (post_id,))[0]["stars_count"]

    return {"status": "success", "starred": starred_now, "stars_count": new_count}


@router.post("/replies/{reply_id}/star")
async def star_reply(
    reply_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Toggle star state on a reply."""
    profile = ensure_community_profile(current_user)
    user_id = profile["id"]

    # Verify reply
    reply = execute_query("SELECT stars_count FROM community_replies WHERE id = %s", (reply_id,))
    if not reply:
        raise HTTPException(status_code=404, detail="Reply not found")

    # Check if already starred
    starred = execute_query(
        "SELECT 1 FROM community_reply_stars WHERE user_id = %s AND reply_id = %s",
        (user_id, reply_id)
    )

    if starred:
        # Unstar
        execute_query(
            "DELETE FROM community_reply_stars WHERE user_id = %s AND reply_id = %s",
            (user_id, reply_id),
            fetch=False
        )
        execute_query(
            "UPDATE community_replies SET stars_count = GREATEST(0, stars_count - 1) WHERE id = %s",
            (reply_id,),
            fetch=False
        )
        starred_now = False
    else:
        # Star
        execute_query(
            "INSERT INTO community_reply_stars (user_id, reply_id) VALUES (%s, %s)",
            (user_id, reply_id),
            fetch=False
        )
        execute_query(
            "UPDATE community_replies SET stars_count = stars_count + 1 WHERE id = %s",
            (reply_id,),
            fetch=False
        )
        starred_now = True

    new_count = execute_query("SELECT stars_count FROM community_replies WHERE id = %s", (reply_id,))[0]["stars_count"]
    return {"status": "success", "starred": starred_now, "stars_count": new_count}


# ==============================================================================
# 6. MARK BEST ANSWER
# ==============================================================================
@router.post("/posts/{post_id}/best-answer/{reply_id}")
async def mark_best_answer(
    post_id: str,
    reply_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Mark a reply as the 'Best Answer' for a post. Creator only."""
    user_id = current_user.get("id")

    # Verify post ownership
    post = execute_query("SELECT user_id, best_answer_id FROM community_posts WHERE id = %s", (post_id,))
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    if str(post[0]["user_id"]) != str(user_id):
        raise HTTPException(status_code=403, detail="Only the post creator can select the best answer")

    # Verify reply belongs to post
    reply = execute_query(
        "SELECT user_id FROM community_replies WHERE id = %s AND post_id = %s",
        (reply_id, post_id)
    )
    if not reply:
        raise HTTPException(status_code=404, detail="Reply not found under this post")

    # Reset any previous best answers for this post
    execute_query(
        "UPDATE community_replies SET is_best = false WHERE post_id = %s",
        (post_id,),
        fetch=False
    )

    # Set new best answer
    execute_query(
        "UPDATE community_replies SET is_best = true WHERE id = %s",
        (reply_id,),
        fetch=False
    )

    execute_query(
        "UPDATE community_posts SET best_answer_id = %s WHERE id = %s",
        (reply_id, post_id),
        fetch=False
    )

    # Notify reply owner
    reply_owner_id = reply[0]["user_id"]
    if str(reply_owner_id) != str(user_id):
        execute_query(
            """
            INSERT INTO community_notifications (user_id, title, content, link)
            VALUES (%s, %s, %s, %s)
            """,
            (
                reply_owner_id,
                "Your Reply marked as Best Answer! 🎉",
                "Your advice or reply was selected as the most helpful answer.",
                f"/community/post/{post_id}"
            ),
            fetch=False
        )

    return {"status": "success", "message": "Best answer selected successfully"}


@router.get("/stats")
async def get_community_stats():
    """Retrieve aggregate stats on community posts, resolved doubts, and active users."""
    counts = execute_query(
        """
        SELECT 
            COUNT(*)::int as total_posts,
            COUNT(CASE WHEN replies_count > 0 THEN 1 END)::int as solved_posts,
            (SELECT COUNT(*)::int FROM community_profiles) as total_users
        FROM community_posts
        """
    )
    
    if not counts:
        return {
            "total_posts": 0,
            "solved_posts": 0,
            "total_users": 0,
            "resolution_rate": 0
        }
        
    total_posts = counts[0]["total_posts"]
    solved_posts = counts[0]["solved_posts"]
    total_users = counts[0]["total_users"]
    
    resolution_rate = int((solved_posts / total_posts) * 100) if total_posts > 0 else 0
    
    return {
        "total_posts": total_posts,
        "solved_posts": solved_posts,
        "total_users": total_users,
        "resolution_rate": resolution_rate
    }


# ==============================================================================
# 7. REAL-TIME CHAT / WORKSHOP ROOMS
# ==============================================================================
@router.get("/chat/{room_id}")
async def get_chat_messages(room_id: str):
    """Retrieve recent chat/message history for a room."""
    messages = execute_query(
        """
        SELECT 
            m.id, m.room_id, m.message, m.created_at,
            u.username, u.display_name, u.avatar_url, u.role as user_role
        FROM community_chat_messages m
        JOIN community_profiles u ON m.user_id = u.id
        WHERE m.room_id = %s
        ORDER BY m.created_at ASC
        LIMIT 100
        """,
        (room_id,)
    )
    return messages or []


@router.post("/chat/{room_id}")
async def post_chat_message(
    room_id: str,
    data: ChatMessageCreate,
    current_user: dict = Depends(get_current_user)
):
    """Post a message into a chat/discussion room. Auto-creates profile."""
    profile = ensure_community_profile(current_user)
    user_id = profile["id"]

    res = execute_query(
        """
        INSERT INTO community_chat_messages (room_id, user_id, message)
        VALUES (%s, %s, %s)
        RETURNING id, created_at
        """,
        (room_id, user_id, data.message)
    )

    if not res:
        raise HTTPException(status_code=500, detail="Failed to post message")

    return {
        "status": "success",
        "message": {
            "id": str(res[0]["id"]),
            "room_id": room_id,
            "message": data.message,
            "created_at": res[0]["created_at"],
            "username": profile["username"],
            "display_name": profile["display_name"],
            "avatar_url": profile["avatar_url"],
            "user_role": profile["role"]
        }
    }


# ==============================================================================
# 8. NOTIFICATIONS
# ==============================================================================
@router.get("/notifications")
async def get_notifications(current_user: dict = Depends(get_current_user)):
    """Retrieve notifications for the authenticated user."""
    user_id = current_user.get("id")
    notifications = execute_query(
        """
        SELECT id, title, content, link, is_read, created_at
        FROM community_notifications
        WHERE user_id = %s
        ORDER BY created_at DESC
        LIMIT 50
        """,
        (user_id,)
    )
    return notifications or []


@router.post("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Mark a notification as read."""
    user_id = current_user.get("id")
    
    # Verify notification ownership
    notification = execute_query(
        "SELECT 1 FROM community_notifications WHERE id = %s AND user_id = %s",
        (notification_id, user_id)
    )
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")

    execute_query(
        "UPDATE community_notifications SET is_read = true WHERE id = %s",
        (notification_id,),
        fetch=False
    )
    
    return {"status": "success", "message": "Notification marked as read"}


# ==============================================================================
# 9. GURU APPLICATION
# ==============================================================================
@router.post("/guru-application")
async def submit_guru_application(
    data: GuruApplicationCreate,
    current_user: dict = Depends(get_current_user)
):
    """
    Submit a Guru badge application. The user will remain a Learner until
    an admin approves the application.
    """
    user_id = current_user.get("id")

    # Check if application already exists
    existing = execute_query(
        "SELECT id, status FROM guru_applications WHERE user_id = %s ORDER BY created_at DESC LIMIT 1",
        (user_id,)
    )
    if existing:
        ex = existing[0]
        if ex["status"] == "approved":
            return {"status": "already_approved", "message": "Your Guru badge is already active."}
        if ex["status"] == "pending":
            return {"status": "already_pending", "message": "Your Guru application is already under review."}
        # Rejected — allow reapplication

    academy_reg = data.academy_reg.strip()

    execute_query(
        """
        INSERT INTO guru_applications (user_id, academy_reg, status)
        VALUES (%s, %s, 'pending')
        """,
        (user_id, academy_reg),
        fetch=False
    )

    # Send a "be patient" notification to the user
    execute_query(
        """
        INSERT INTO community_notifications (user_id, title, content, link)
        VALUES (%s, %s, %s, %s)
        """,
        (
            user_id,
            "Guru Application Received 🙏",
            "Your application for the Guru badge has been submitted. "
            "Please be patient while our team verifies your credentials. "
            "You will be notified here once it has been reviewed.",
            "/community"
        ),
        fetch=False
    )

    logger.info("guru_application_submitted", user_id=user_id, has_academy_reg=bool(academy_reg))
    return {"status": "success", "message": "Your Guru application has been submitted for review."}

