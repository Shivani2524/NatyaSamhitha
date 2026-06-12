"""
Admin API Router — All admin portal endpoints.
Protected by role-based access control.
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from app.core.auth import require_any_admin, require_admin, require_super_admin, get_user_role
from app.core.config import settings
from app.core.logging import get_logger
from app.services.database import execute_query
from app.services.cache_service import cache_service
import httpx
import json
import csv
import io
from datetime import datetime, timedelta

router = APIRouter()
logger = get_logger("admin")


# ── Helpers ─────────────────────────────────────────────────

async def log_audit(admin_id: str, action: str, target_type: str = None,
                    target_id: str = None, details: dict = None):
    """Log an admin action to the audit trail."""
    try:
        execute_query(
            """INSERT INTO admin_audit_log (admin_id, action, target_type, target_id, details)
               VALUES (%s, %s, %s, %s, %s)""",
            (admin_id, action, target_type, target_id, json.dumps(details or {})),
            fetch=False
        )
    except Exception as e:
        logger.error("audit_log_failed", error=str(e))


async def supabase_admin_request(method: str, path: str, body: dict = None):
    """Make an authenticated request to Supabase Admin API."""
    async with httpx.AsyncClient() as client:
        kwargs = {
            "headers": {
                "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
                "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
                "Content-Type": "application/json",
            },
            "timeout": 15.0,
        }
        if body is not None and method.lower() != "get":
            kwargs["json"] = body
        resp = await getattr(client, method)(
            f"{settings.SUPABASE_URL}{path}",
            **kwargs,
        )
    return resp


# ═══════════════════════════════════════════════════════════
#  MODULE 1: Dashboard
# ═══════════════════════════════════════════════════════════

@router.get("/dashboard")
async def get_dashboard(user: dict = Depends(require_any_admin)):
    """Single optimized call returning all dashboard data."""

    # Stats from database
    shloka_count = execute_query("SELECT COUNT(*) as count FROM shlokas")
    doc_count = execute_query("SELECT COUNT(*) as count FROM documents")
    feedback_all = execute_query(
        "SELECT COUNT(*) as total, "
        "COUNT(*) FILTER (WHERE feedback = 1) as positive, "
        "COUNT(*) FILTER (WHERE feedback = -1) as negative "
        "FROM feedback_log"
    )
    query_count = execute_query("SELECT COUNT(*) as count FROM query_logs")
    query_today = execute_query(
        "SELECT COUNT(*) as count FROM query_logs WHERE created_at >= CURRENT_DATE"
    )

    # User count from Supabase Admin API
    user_count = 0
    active_today = 0
    try:
        resp = await supabase_admin_request("get", "/auth/v1/admin/users?per_page=1&page=1")
        if resp.status_code == 200:
            data = resp.json()
            user_count = data.get("total", len(data.get("users", [])))
            # Get active today
            resp2 = await supabase_admin_request("get", "/auth/v1/admin/users?per_page=1000&page=1")
            if resp2.status_code == 200:
                users = resp2.json().get("users", [])
                user_count = len(users)
                today = datetime.utcnow().replace(hour=0, minute=0, second=0)
                active_today = sum(
                    1 for u in users
                    if u.get("last_sign_in_at") and
                    datetime.fromisoformat(u["last_sign_in_at"].replace("Z", "+00:00")).replace(tzinfo=None) >= today
                )
    except Exception as e:
        logger.warning("user_count_failed", error=str(e))

    fb = feedback_all[0] if feedback_all else {"total": 0, "positive": 0, "negative": 0}
    total_fb = fb["total"] or 0
    positive_fb = fb["positive"] or 0
    approval = round((positive_fb / total_fb * 100), 1) if total_fb > 0 else 0

    # Chart data — queries per day (last 30 days)
    query_trend = execute_query(
        """SELECT DATE(created_at) as date, COUNT(*) as count
           FROM query_logs WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
           GROUP BY DATE(created_at) ORDER BY date"""
    ) or []

    # Chart data — feedback per day (last 30 days)
    feedback_trend = execute_query(
        """SELECT DATE(created_at) as date,
                  COUNT(*) FILTER (WHERE feedback = 1) as positive,
                  COUNT(*) FILTER (WHERE feedback = -1) as negative
           FROM feedback_log WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
           GROUP BY DATE(created_at) ORDER BY date"""
    ) or []

    # Recent activity
    recent_queries = execute_query(
        "SELECT query_text, created_at FROM query_logs ORDER BY created_at DESC LIMIT 5"
    ) or []
    recent_feedback = execute_query(
        "SELECT query_id, feedback, created_at FROM feedback_log ORDER BY created_at DESC LIMIT 5"
    ) or []

    return {
        "stats": {
            "shlokas": shloka_count[0]["count"] if shloka_count else 0,
            "documents": doc_count[0]["count"] if doc_count else 0,
            "users": user_count,
            "active_today": active_today,
            "total_queries": query_count[0]["count"] if query_count else 0,
            "queries_today": query_today[0]["count"] if query_today else 0,
            "approval_rate": approval,
            "total_feedback": total_fb,
            "positive_feedback": positive_fb,
            "negative_feedback": fb["negative"] or 0,
        },
        "query_trend": [{"date": str(r["date"]), "count": r["count"]} for r in query_trend],
        "feedback_trend": [
            {"date": str(r["date"]), "positive": r["positive"], "negative": r["negative"]}
            for r in feedback_trend
        ],
        "recent_activity": {
            "queries": [
                {
                    "query_text": r["query_text"][:100],
                    "created_at": str(r["created_at"]),
                    "text": r["query_text"][:100],
                    "time": str(r["created_at"])
                }
                for r in recent_queries
            ],
            "feedback": [{"query_id": r["query_id"], "feedback": r["feedback"], "time": str(r["created_at"])} for r in recent_feedback],
        }
    }


# ═══════════════════════════════════════════════════════════
#  MODULE 2: User Management
# ═══════════════════════════════════════════════════════════

@router.get("/users")
async def list_users(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str = Query(None),
    user: dict = Depends(require_any_admin),
):
    """List all users with pagination and search."""
    resp = await supabase_admin_request("get", f"/auth/v1/admin/users?page={page}&per_page={per_page}")
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail="Failed to fetch users from Supabase")

    data = resp.json()
    users = data.get("users", [])

    if search:
        search_lower = search.lower()
        users = [u for u in users if search_lower in (u.get("email", "").lower())]

    # Fetch community roles in bulk
    user_ids = [u["id"] for u in users]
    community_roles = {}
    if user_ids:
        placeholders = ",".join(["%s"] * len(user_ids))
        rows = execute_query(
            f"SELECT id, role FROM community_profiles WHERE id IN ({placeholders})",
            user_ids
        ) or []
        community_roles = {str(r["id"]): r["role"] for r in rows}

    return {
        "users": [
            {
                "id": u["id"],
                "email": u.get("email", ""),
                "provider": u.get("app_metadata", {}).get("provider", "email"),
                "role": u.get("app_metadata", {}).get("role", "user"),
                "community_role": community_roles.get(u["id"]),
                "created_at": u.get("created_at"),
                "last_sign_in_at": u.get("last_sign_in_at"),
                "banned_until": u.get("banned_until"),
            }
            for u in users
        ],
        "total": data.get("total", len(users)),
        "page": page,
        "per_page": per_page,
    }


@router.get("/users/{user_id}")
async def get_user_detail(user_id: str, user: dict = Depends(require_any_admin)):
    """Get a single user's detail including their activity."""
    resp = await supabase_admin_request("get", f"/auth/v1/admin/users/{user_id}")
    if resp.status_code != 200:
        raise HTTPException(status_code=404, detail="User not found")

    u = resp.json()
    queries = execute_query(
        "SELECT query_text, created_at FROM query_logs WHERE user_id = %s ORDER BY created_at DESC LIMIT 10",
        (user_id,)
    ) or []
    feedback = execute_query(
        "SELECT query_id, feedback, created_at FROM feedback_log WHERE user_id = %s ORDER BY created_at DESC LIMIT 10",
        (user_id,)
    ) or []

    # Fetch community profile role
    cp = execute_query("SELECT role FROM community_profiles WHERE id = %s", (user_id,))
    community_role = cp[0]["role"] if cp else None

    return {
        "id": u["id"],
        "email": u.get("email", ""),
        "provider": u.get("app_metadata", {}).get("provider", "email"),
        "role": u.get("app_metadata", {}).get("role", "user"),
        "community_role": community_role,
        "created_at": u.get("created_at"),
        "last_sign_in_at": u.get("last_sign_in_at"),
        "banned_until": u.get("banned_until"),
        "recent_queries": [{"text": q["query_text"][:100], "time": str(q["created_at"])} for q in queries],
        "recent_feedback": [{"query_id": f["query_id"], "feedback": f["feedback"], "time": str(f["created_at"])} for f in feedback],
    }


@router.post("/users/{user_id}/role")
async def update_user_role(user_id: str, body: dict, user: dict = Depends(require_super_admin)):
    """Update a user's platform role. Super admin only."""
    new_role = body.get("role")
    if new_role not in ["super_admin", "admin", "moderator", "user"]:
        raise HTTPException(status_code=400, detail="Invalid role")

    resp = await supabase_admin_request("put", f"/auth/v1/admin/users/{user_id}", {
        "app_metadata": {"role": new_role}
    })
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail="Failed to update role")

    await log_audit(user["id"], "role_change", "user", user_id, {"new_role": new_role})
    return {"status": "success", "new_role": new_role}


@router.post("/users/{user_id}/community-role")
async def update_user_community_role(user_id: str, body: dict, user: dict = Depends(require_super_admin)):
    """Update a user's community role (guru/learner). Super admin only."""
    new_role = body.get("community_role")
    if new_role not in ["guru", "learner", "expert", "member"]:
        raise HTTPException(status_code=400, detail="Invalid community role. Must be guru, learner, expert, or member.")

    # Upsert: update if profile exists, do nothing if not
    existing = execute_query("SELECT id FROM community_profiles WHERE id = %s", (user_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Community profile not found for this user. The user must log in at least once.")

    execute_query(
        "UPDATE community_profiles SET role = %s WHERE id = %s",
        (new_role, user_id),
        fetch=False
    )

    await log_audit(user["id"], "community_role_change", "user", user_id, {"new_community_role": new_role})
    return {"status": "success", "community_role": new_role}


@router.post("/users/{user_id}/ban")
async def ban_user(user_id: str, body: dict, user: dict = Depends(require_super_admin)):
    """Ban or unban a user. Super admin only."""
    banned = body.get("banned", True)
    ban_duration = body.get("duration", "876000h")  # ~100 years = permanent

    resp = await supabase_admin_request("put", f"/auth/v1/admin/users/{user_id}", {
        "ban_duration": ban_duration if banned else "none"
    })
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail="Failed to update ban status")

    await log_audit(user["id"], "ban" if banned else "unban", "user", user_id, {"duration": ban_duration})
    return {"status": "success", "banned": banned}


@router.delete("/users/{user_id}")
async def delete_user(user_id: str, user: dict = Depends(require_super_admin)):
    """Delete a user. Super admin only."""
    resp = await supabase_admin_request("delete", f"/auth/v1/admin/users/{user_id}")
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail="Failed to delete user")

    await log_audit(user["id"], "delete_user", "user", user_id)
    return {"status": "success"}


# ═══════════════════════════════════════════════════════════
#  MODULE 2b: Guru Applications
# ═══════════════════════════════════════════════════════════

@router.get("/guru-applications")
async def list_guru_applications(
    status: str = Query("pending", enum=["pending", "approved", "rejected", "all"]),
    user: dict = Depends(require_any_admin),
):
    """List Guru badge applications, defaulting to pending ones."""
    conditions = []
    params = []

    if status != "all":
        conditions.append("ga.status = %s")
        params.append(status)

    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    rows = execute_query(
        f"""
        SELECT ga.id, ga.user_id, ga.academy_reg, ga.status, ga.created_at,
               ga.reviewed_at, cp.username, cp.display_name
        FROM guru_applications ga
        LEFT JOIN community_profiles cp ON cp.id = ga.user_id
        {where}
        ORDER BY ga.created_at DESC
        """,
        params
    ) or []

    # Enrich with emails from Supabase
    result = []
    for row in rows:
        entry = dict(row)
        entry["created_at"] = str(row["created_at"]) if row["created_at"] else None
        entry["reviewed_at"] = str(row["reviewed_at"]) if row["reviewed_at"] else None
        try:
            resp = await supabase_admin_request("get", f"/auth/v1/admin/users/{row['user_id']}")
            if resp.status_code == 200:
                entry["email"] = resp.json().get("email", "")
        except Exception:
            entry["email"] = ""
        result.append(entry)

    return {"applications": result, "total": len(result)}


@router.post("/guru-applications/{application_id}/review")
async def review_guru_application(
    application_id: str,
    body: dict,
    user: dict = Depends(require_any_admin),
):
    """
    Approve or reject a Guru badge application.
    body: { "action": "approve" | "reject" }
    """
    action = body.get("action")
    if action not in ["approve", "reject"]:
        raise HTTPException(status_code=400, detail="action must be 'approve' or 'reject'")

    app_rows = execute_query(
        "SELECT id, user_id, status FROM guru_applications WHERE id = %s",
        (application_id,)
    )
    if not app_rows:
        raise HTTPException(status_code=404, detail="Application not found")

    application = app_rows[0]
    if application["status"] != "pending":
        raise HTTPException(status_code=400, detail=f"Application is already {application['status']}")

    applicant_id = str(application["user_id"])
    new_status = "approved" if action == "approve" else "rejected"

    # Update application record
    execute_query(
        """
        UPDATE guru_applications
        SET status = %s, reviewed_by = %s, reviewed_at = now()
        WHERE id = %s
        """,
        (new_status, user["id"], application_id),
        fetch=False
    )

    if action == "approve":
        # Update community profile role to 'guru'
        existing_profile = execute_query(
            "SELECT id FROM community_profiles WHERE id = %s", (applicant_id,)
        )
        if existing_profile:
            execute_query(
                "UPDATE community_profiles SET role = 'guru' WHERE id = %s",
                (applicant_id,),
                fetch=False
            )

        # Notify the user
        execute_query(
            """
            INSERT INTO community_notifications (user_id, title, content, link)
            VALUES (%s, %s, %s, %s)
            """,
            (
                applicant_id,
                "Guru Badge Granted! 🎓",
                "Congratulations! Your Guru application has been approved. "
                "You now carry the Guru badge on Natya Samhita.",
                "/community"
            ),
            fetch=False
        )
    else:
        # Notify on rejection too
        execute_query(
            """
            INSERT INTO community_notifications (user_id, title, content, link)
            VALUES (%s, %s, %s, %s)
            """,
            (
                applicant_id,
                "Guru Application Update",
                "Thank you for applying for the Guru badge. Unfortunately we could not "
                "verify your credentials at this time. Please contact support for assistance.",
                "/community"
            ),
            fetch=False
        )

    await log_audit(
        user["id"], f"guru_application_{action}", "guru_application",
        application_id, {"applicant_id": applicant_id}
    )
    return {"status": "success", "application_id": application_id, "new_status": new_status}


# ═══════════════════════════════════════════════════════════
#  MODULE 3: Content Management (Shlokas)
# ═══════════════════════════════════════════════════════════

@router.get("/shlokas")
async def list_shlokas(
    page: int = Query(1, ge=1),
    per_page: int = Query(25, ge=1, le=100),
    search: str = Query(None),
    chapter: str = Query(None),
    category: str = Query(None),
    sort_by: str = Query("shloka_index"),
    sort_dir: str = Query("asc"),
    user: dict = Depends(require_any_admin),
):
    """List shlokas with search, filter, sort, pagination."""
    conditions = []
    params = []

    if search:
        conditions.append("(sanskrit ILIKE %s OR shloka_iast ILIKE %s OR translation ILIKE %s OR explanation ILIKE %s)")
        params.extend([f"%{search}%"] * 4)
    if chapter:
        conditions.append("chapter = %s")
        params.append(chapter)
    if category:
        conditions.append("category = %s")
        params.append(category)

    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    allowed_sorts = {"shloka_index", "chapter", "category", "created_at"}
    sort_col = sort_by if sort_by in allowed_sorts else "shloka_index"
    direction = "DESC" if sort_dir.lower() == "desc" else "ASC"

    total = execute_query(f"SELECT COUNT(*) as count FROM shlokas {where}", params)
    offset = (page - 1) * per_page

    rows = execute_query(
        f"""SELECT id, shloka_index, chapter, category,
                   LEFT(sanskrit, 80) as sanskrit_preview,
                   LEFT(shloka_iast, 80) as iast_preview,
                   LEFT(translation, 100) as translation_preview,
                   created_at
            FROM shlokas {where}
            ORDER BY {sort_col} {direction}
            LIMIT %s OFFSET %s""",
        params + [per_page, offset]
    ) or []

    return {
        "shlokas": [dict(r) for r in rows],
        "total": total[0]["count"] if total else 0,
        "page": page,
        "per_page": per_page,
    }


@router.get("/shlokas/chapters")
async def get_chapters(user: dict = Depends(require_any_admin)):
    """Get all unique chapters and categories for filters."""
    chapters = execute_query("SELECT DISTINCT chapter FROM shlokas WHERE chapter IS NOT NULL ORDER BY chapter") or []
    categories = execute_query("SELECT DISTINCT category FROM shlokas WHERE category IS NOT NULL ORDER BY category") or []
    return {
        "chapters": [r["chapter"] for r in chapters],
        "categories": [r["category"] for r in categories],
    }


@router.get("/shlokas/{shloka_id}")
async def get_shloka_detail(shloka_id: str, user: dict = Depends(require_any_admin)):
    """Get full shloka detail for editing."""
    rows = execute_query(
        """SELECT id, shloka_index, sanskrit, shloka_iast, transliteration,
                  translation, explanation, application, chapter, category, metadata, created_at
           FROM shlokas WHERE id = %s""",
        (shloka_id,)
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Shloka not found")
    return dict(rows[0])


@router.put("/shlokas/{shloka_id}")
async def update_shloka(shloka_id: str, body: dict, user: dict = Depends(require_admin)):
    """Update shloka fields."""
    allowed = {"sanskrit", "shloka_iast", "transliteration", "translation", "explanation", "application", "chapter", "category"}
    updates = {k: v for k, v in body.items() if k in allowed}
    if not updates:
        raise HTTPException(status_code=400, detail="No valid fields to update")

    set_clause = ", ".join(f"{k} = %s" for k in updates)
    values = list(updates.values()) + [shloka_id]

    execute_query(f"UPDATE shlokas SET {set_clause} WHERE id = %s", values, fetch=False)
    await log_audit(user["id"], "edit_shloka", "shloka", shloka_id, {"fields": list(updates.keys())})
    return {"status": "success"}


@router.get("/documents")
async def list_documents(user: dict = Depends(require_any_admin)):
    """List all documents with shloka counts."""
    rows = execute_query(
        """SELECT d.id, d.title, d.source_type, d.source_path, d.created_at,
                  COUNT(s.id) as shloka_count
           FROM documents d LEFT JOIN shlokas s ON s.document_id = d.id
           GROUP BY d.id ORDER BY d.created_at"""
    ) or []
    return {"documents": [dict(r) for r in rows]}


# ═══════════════════════════════════════════════════════════
#  MODULE 4: Query Monitoring
# ═══════════════════════════════════════════════════════════

@router.get("/queries")
async def list_queries(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    search: str = Query(None),
    filter_type: str = Query(None),
    user: dict = Depends(require_any_admin),
):
    """List query logs with filtering."""
    conditions = []
    params = []

    if search:
        conditions.append("query_text ILIKE %s")
        params.append(f"%{search}%")
    if filter_type == "today":
        conditions.append("created_at >= CURRENT_DATE")
    elif filter_type == "slow":
        conditions.append("latency_ms > 5000")
    elif filter_type == "negative":
        conditions.append("feedback = -1")
    elif filter_type == "empty":
        conditions.append("(response_text IS NULL OR response_text = '')")

    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    total = execute_query(f"SELECT COUNT(*) as count FROM query_logs {where}", params)
    offset = (page - 1) * per_page

    rows = execute_query(
        f"""SELECT q.id, q.query_text, LEFT(q.response_text, 200) as response_preview,
                   q.model_used, q.latency_ms, q.feedback, q.created_at, q.user_id,
                   u.email as user_email
            FROM query_logs q
            LEFT JOIN auth.users u ON q.user_id = u.id
            {where.replace('query_text', 'q.query_text').replace('created_at', 'q.created_at').replace('latency_ms', 'q.latency_ms').replace('feedback', 'q.feedback') if where else ''}
            ORDER BY q.created_at DESC LIMIT %s OFFSET %s""",
        params + [per_page, offset]
    ) or []

    return {
        "queries": [dict(r) for r in rows],
        "total": total[0]["count"] if total else 0,
        "page": page,
        "per_page": per_page,
    }


@router.get("/queries/flagged")
async def get_flagged_queries(user: dict = Depends(require_any_admin)):
    """Get queries needing attention."""
    slow = execute_query(
        "SELECT COUNT(*) as count FROM query_logs WHERE latency_ms > 5000"
    )
    negative = execute_query(
        "SELECT COUNT(*) as count FROM query_logs WHERE feedback = -1"
    )
    empty = execute_query(
        "SELECT COUNT(*) as count FROM query_logs WHERE response_text IS NULL OR response_text = ''"
    )
    return {
        "slow_queries": slow[0]["count"] if slow else 0,
        "negative_feedback": negative[0]["count"] if negative else 0,
        "empty_responses": empty[0]["count"] if empty else 0,
    }


@router.get("/queries/popular")
async def get_popular_queries(user: dict = Depends(require_any_admin)):
    """Get most frequently asked queries."""
    rows = execute_query(
        """SELECT query_text, COUNT(*) as count
           FROM query_logs GROUP BY query_text
           ORDER BY count DESC LIMIT 10"""
    ) or []
    return {"popular": [dict(r) for r in rows]}


# ═══════════════════════════════════════════════════════════
#  MODULE 5: Feedback Analytics
# ═══════════════════════════════════════════════════════════

@router.get("/feedback/summary")
async def feedback_summary(user: dict = Depends(require_any_admin)):
    """Aggregated feedback statistics."""
    result = execute_query(
        """SELECT COUNT(*) as total,
                  COUNT(*) FILTER (WHERE feedback = 1) as positive,
                  COUNT(*) FILTER (WHERE feedback = -1) as negative
           FROM feedback_log"""
    )
    r = result[0] if result else {"total": 0, "positive": 0, "negative": 0}
    total = r["total"] or 0
    pos = r["positive"] or 0
    neg = r["negative"] or 0
    net = round(((pos - neg) / total * 100), 1) if total > 0 else 0
    return {"total": total, "positive": pos, "negative": neg, "net_satisfaction": net}


@router.get("/feedback/trend")
async def feedback_trend(user: dict = Depends(require_any_admin)):
    """Daily feedback trend for charting."""
    rows = execute_query(
        """SELECT DATE(created_at) as date,
                  COUNT(*) FILTER (WHERE feedback = 1) as positive,
                  COUNT(*) FILTER (WHERE feedback = -1) as negative
           FROM feedback_log WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
           GROUP BY DATE(created_at) ORDER BY date"""
    ) or []
    return {"trend": [{"date": str(r["date"]), "positive": r["positive"], "negative": r["negative"]} for r in rows]}


@router.get("/feedback/detailed")
async def feedback_detailed(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    user: dict = Depends(require_any_admin),
):
    """Enhanced feedback list with query text."""
    offset = (page - 1) * per_page
    total = execute_query("SELECT COUNT(*) as count FROM feedback_log")
    rows = execute_query(
        """SELECT f.id, f.query_id, f.feedback, f.created_at, f.user_id,
                  q.query_text, LEFT(q.response_text, 200) as response_preview,
                  u.email as user_email
           FROM feedback_log f
           LEFT JOIN query_logs q ON f.query_id = q.id::text
           LEFT JOIN auth.users u ON f.user_id = u.id
           ORDER BY f.created_at DESC LIMIT %s OFFSET %s""",
        [per_page, offset]
    ) or []
    return {
        "feedback": [dict(r) for r in rows],
        "total": total[0]["count"] if total else 0,
        "page": page,
    }


# ═══════════════════════════════════════════════════════════
#  MODULE 6: System Operations
# ═══════════════════════════════════════════════════════════

@router.get("/system/health")
async def system_health(user: dict = Depends(require_admin)):
    """Check health of all services."""
    health = {}

    # Database
    try:
        execute_query("SELECT 1 as ok")
        health["database"] = {"status": "healthy", "message": "Connected"}
    except Exception as e:
        health["database"] = {"status": "unhealthy", "message": str(e)}

    # Redis
    try:
        if cache_service.enabled and cache_service.client:
            await cache_service.client.ping()
            health["redis"] = {"status": "healthy", "message": "Connected"}
        else:
            health["redis"] = {"status": "unhealthy", "message": "Not configured"}
    except Exception as e:
        health["redis"] = {"status": "unhealthy", "message": str(e)}

    # Supabase Auth
    try:
        resp = await supabase_admin_request("get", "/auth/v1/health")
        if resp.status_code == 200:
            health["supabase"] = {"status": "healthy", "message": "Auth service OK"}
        else:
            health["supabase"] = {"status": "unhealthy", "message": f"HTTP {resp.status_code}"}
    except Exception as e:
        health["supabase"] = {"status": "unhealthy", "message": str(e)}

    # LLM API (OpenRouter)
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get("https://openrouter.ai/api/v1/auth/key",
                                    headers={"Authorization": f"Bearer {settings.SUPABASE_ANON_KEY}"},
                                    timeout=5.0)
        health["llm_api"] = {"status": "healthy", "message": "OpenRouter reachable"}
    except Exception:
        health["llm_api"] = {"status": "unknown", "message": "Could not verify"}

    health["backend"] = {"status": "healthy", "message": "API running"}
    return health


@router.post("/cache/clear")
async def clear_cache(user: dict = Depends(require_admin)):
    """Clear all cached queries."""
    await cache_service.clear_all()
    await log_audit(user["id"], "cache_clear", "system")
    return {"status": "success", "message": "Cache cleared"}


@router.post("/export/shlokas")
async def export_shlokas(user: dict = Depends(require_admin)):
    """Export all shlokas as CSV."""
    rows = execute_query(
        """SELECT shloka_index, chapter, category, sanskrit, shloka_iast,
                  transliteration, translation, explanation, application
           FROM shlokas ORDER BY chapter, shloka_index"""
    ) or []

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=[
        "shloka_index", "chapter", "category", "sanskrit", "shloka_iast",
        "transliteration", "translation", "explanation", "application"
    ])
    writer.writeheader()
    for row in rows:
        writer.writerow(dict(row))

    output.seek(0)
    await log_audit(user["id"], "export_shlokas", "system")
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=shlokas_export.csv"}
    )


@router.post("/export/feedback")
async def export_feedback(user: dict = Depends(require_admin)):
    """Export feedback log as CSV."""
    rows = execute_query(
        "SELECT query_id, feedback, created_at FROM feedback_log ORDER BY created_at DESC"
    ) or []

    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=["query_id", "feedback", "created_at"])
    writer.writeheader()
    for row in rows:
        writer.writerow({"query_id": row["query_id"], "feedback": row["feedback"], "created_at": str(row["created_at"])})

    output.seek(0)
    await log_audit(user["id"], "export_feedback", "system")
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=feedback_export.csv"}
    )


# ═══════════════════════════════════════════════════════════
#  MODULE 7: Audit Log
# ═══════════════════════════════════════════════════════════

@router.get("/audit-log")
async def get_audit_log(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    action_filter: str = Query(None),
    user: dict = Depends(require_super_admin),
):
    """View admin audit trail. Super admin only."""
    conditions = []
    params = []
    if action_filter:
        conditions.append("action = %s")
        params.append(action_filter)

    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    offset = (page - 1) * per_page
    total = execute_query(f"SELECT COUNT(*) as count FROM admin_audit_log {where}", params)

    rows = execute_query(
        f"""SELECT a.id, a.action, a.target_type, a.target_id, a.details, a.created_at,
                   u.email as admin_email
            FROM admin_audit_log a LEFT JOIN auth.users u ON a.admin_id = u.id
            {where} ORDER BY a.created_at DESC LIMIT %s OFFSET %s""",
        params + [per_page, offset]
    ) or []

    return {
        "logs": [dict(r) for r in rows],
        "total": total[0]["count"] if total else 0,
        "page": page,
    }


# ═══════════════════════════════════════════════════════════
#  MODULE 8: Shloka Re-Embedding
# ═══════════════════════════════════════════════════════════

@router.post("/shlokas/{shloka_id}/embed")
async def re_embed_shloka(shloka_id: str, user: dict = Depends(require_admin)):
    """Regenerate embedding for a single shloka."""
    rows = execute_query(
        "SELECT id, shloka_iast, sanskrit FROM shlokas WHERE id = %s",
        (shloka_id,)
    )
    if not rows:
        raise HTTPException(status_code=404, detail="Shloka not found")

    shloka = rows[0]
    text_to_embed = shloka["shloka_iast"] or shloka["sanskrit"] or ""
    if not text_to_embed.strip():
        raise HTTPException(status_code=400, detail="Shloka has no text to embed")

    try:
        from sentence_transformers import SentenceTransformer
        from ai_core.config import ai_settings as ais

        model = SentenceTransformer(ais.EMBEDDING_MODEL_NAME, device="cpu")
        embedding = model.encode([text_to_embed], normalize_embeddings=True)[0]
        embedding_str = "[" + ",".join(str(v) for v in embedding.tolist()) + "]"

        execute_query(
            "UPDATE shlokas SET embedding = %s::vector WHERE id = %s",
            (embedding_str, shloka_id),
            fetch=False
        )

        await log_audit(user["id"], "re_embed", "shloka", shloka_id)
        return {"status": "success", "message": f"Re-embedded shloka {shloka_id}"}

    except Exception as e:
        logger.error("re_embed_failed", error=str(e))
        raise HTTPException(status_code=500, detail="Embedding operation failed. Check server logs for details.")


# ═══════════════════════════════════════════════════════════
#  MODULE 9: AI Quality Scoring
# ═══════════════════════════════════════════════════════════

@router.post("/quality/scan")
async def ai_quality_scan(
    body: dict = None,
    user: dict = Depends(require_admin),
):
    """
    Run AI quality scoring on shlokas. Scores each shloka on:
    - Completeness (has Sanskrit + translation)
    - Consistency (no garbled text)
    - Translation quality (coherent English)

    Accepts optional body: { "limit": 50, "offset": 0 }
    """
    limit = (body or {}).get("limit", 50)
    offset = (body or {}).get("offset", 0)

    rows = execute_query(
        """SELECT id, shloka_index, chapter,
                  LEFT(sanskrit, 200) as sanskrit,
                  LEFT(shloka_iast, 200) as iast,
                  LEFT(translation, 300) as translation,
                  LEFT(explanation, 300) as explanation
           FROM shlokas ORDER BY shloka_index LIMIT %s OFFSET %s""",
        [limit, offset]
    ) or []

    if not rows:
        return {"scores": [], "total_scanned": 0, "message": "No shlokas to scan"}

    # Rule-based scoring (free, no LLM cost)
    scores = []
    for row in rows:
        score = 0
        issues = []

        # 1. Has Sanskrit text?
        sanskrit = (row.get("sanskrit") or "").strip()
        if len(sanskrit) > 20:
            score += 25
        elif len(sanskrit) > 0:
            score += 10
            issues.append("Short Sanskrit text")
        else:
            issues.append("Missing Sanskrit text")

        # 2. Has IAST?
        iast = (row.get("iast") or "").strip()
        if len(iast) > 20:
            score += 25
        elif len(iast) > 0:
            score += 10
            issues.append("Short IAST text")
        else:
            issues.append("Missing IAST")

        # 3. Has translation?
        translation = (row.get("translation") or "").strip()
        if len(translation) > 30:
            score += 25
        elif len(translation) > 0:
            score += 10
            issues.append("Short translation")
        else:
            issues.append("Missing translation")

        # 4. Has explanation?
        explanation = (row.get("explanation") or "").strip()
        if len(explanation) > 30:
            score += 25
        elif len(explanation) > 0:
            score += 10
            issues.append("Short explanation")
        else:
            issues.append("Missing explanation")

        # 5. Check for garbled text (sequences of repeated chars)
        import re
        for field_name, field_val in [("sanskrit", sanskrit), ("iast", iast)]:
            if field_val and re.search(r'(.)\1{5,}', field_val):
                score = max(0, score - 15)
                issues.append(f"Possible garbled {field_name}")

        stars = min(5, max(1, round(score / 20)))

        scores.append({
            "id": row["id"],
            "shloka_index": row["shloka_index"],
            "chapter": row.get("chapter"),
            "score": score,
            "stars": stars,
            "issues": issues,
        })

    await log_audit(user["id"], "quality_scan", "system", details={
        "shlokas_scanned": len(scores),
        "avg_score": round(sum(s["score"] for s in scores) / len(scores), 1) if scores else 0
    })

    return {
        "scores": scores,
        "total_scanned": len(scores),
        "average_score": round(sum(s["score"] for s in scores) / len(scores), 1) if scores else 0,
        "average_stars": round(sum(s["stars"] for s in scores) / len(scores), 1) if scores else 0,
    }

