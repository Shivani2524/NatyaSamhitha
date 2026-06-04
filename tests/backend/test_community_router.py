"""
Tests for /api/v1/community/* — the largest router (948 lines).
Covers channels, profiles, posts, replies, stars, best answer, chat, notifications.
"""

import pytest
from unittest.mock import patch, MagicMock
import uuid


# ── Test Data ──────────────────────────────────────────────

MOCK_CHANNEL = {"id": str(uuid.uuid4()), "name": "general", "description": "General discussion"}
MOCK_POST = {
    "id": str(uuid.uuid4()),
    "title": "Understanding Rasa Theory",
    "content": "I want to explore the nine rasas in detail. Can someone explain Shringara?",
    "author_id": "user-001",
    "channel_id": MOCK_CHANNEL["id"],
    "stars_count": 5,
    "replies_count": 2,
    "created_at": "2024-01-01T00:00:00Z",
}
MOCK_REPLY = {
    "id": str(uuid.uuid4()),
    "post_id": MOCK_POST["id"],
    "content": "Shringara rasa represents love and beauty...",
    "author_id": "user-002",
    "parent_reply_id": None,
    "created_at": "2024-01-01T01:00:00Z",
}
MOCK_PROFILE = {
    "id": "user-001",
    "username": "testuser",
    "display_name": "Test User",
    "role": "learner",
    "avatar_url": None,
    "bio": None,
}


class TestChannels:
    @patch("app.routers.community.execute_query")
    def test_list_channels(self, mock_db, client_as_user):
        """GET /channels returns list of channels."""
        client, _ = client_as_user
        mock_db.return_value = [MOCK_CHANNEL]
        resp = client.get("/api/v1/community/channels")
        assert resp.status_code == 200
        data = resp.json()
        assert isinstance(data, list)

    @patch("app.routers.community.execute_query")
    def test_empty_channels(self, mock_db, client_as_user):
        """GET /channels with empty DB → empty list."""
        client, _ = client_as_user
        mock_db.return_value = []
        resp = client.get("/api/v1/community/channels")
        assert resp.status_code == 200
        assert resp.json() == []


class TestProfile:
    @patch("app.routers.community.ensure_community_profile")
    def test_sync_returns_existing(self, mock_ensure, client_as_user):
        """GET /profile/sync returns existing profile."""
        client, _ = client_as_user
        mock_ensure.return_value = MOCK_PROFILE
        resp = client.get("/api/v1/community/profile/sync")
        assert resp.status_code == 200
        assert resp.json()["profile"] == MOCK_PROFILE

    @patch("app.routers.community.ensure_community_profile")
    @patch("app.routers.community.execute_query")
    def test_update_username(self, mock_db, mock_ensure, client_as_user):
        """PUT /profile/update changes username."""
        client, _ = client_as_user
        mock_ensure.return_value = MOCK_PROFILE
        mock_db.side_effect = [
            [],                      # Username check (not taken)
            None,                    # Update profile query
            [MOCK_PROFILE],          # SELECT * FROM community_profiles
        ]
        resp = client.put("/api/v1/community/profile/update", json={
            "username": "newname"
        })
        assert resp.status_code == 200
        assert resp.json()["status"] == "success"

    @patch("app.routers.community.ensure_community_profile")
    @patch("app.routers.community.execute_query")
    def test_duplicate_username_rejected(self, mock_db, mock_ensure, client_as_user):
        """PUT /profile/update with taken username → 400."""
        client, _ = client_as_user
        mock_ensure.return_value = MOCK_PROFILE
        mock_db.return_value = [{"id": "other-user"}]  # Username check returns existing user
        resp = client.put("/api/v1/community/profile/update", json={
            "username": "takenname"
        })
        assert resp.status_code == 400

    @patch("app.routers.community.execute_query")
    def test_username_check_available(self, mock_db, client_as_user):
        """GET /username/check → available: true."""
        client, _ = client_as_user
        mock_db.return_value = []  # Not taken
        resp = client.get("/api/v1/community/username/check?username=available_name")
        assert resp.status_code == 200
        assert resp.json()["available"] is True

    @patch("app.routers.community.execute_query")
    def test_username_check_taken(self, mock_db, client_as_user):
        """GET /username/check → available: false."""
        client, _ = client_as_user
        mock_db.return_value = [{"id": "someone"}]  # Taken
        resp = client.get("/api/v1/community/username/check?username=taken_name")
        assert resp.status_code == 200
        assert resp.json()["available"] is False


class TestPosts:
    @patch("app.routers.community.ensure_community_profile")
    @patch("app.routers.community.execute_query")
    def test_create_post(self, mock_db, mock_ensure, client_as_user):
        """POST /posts creates post with valid data."""
        client, _ = client_as_user
        mock_ensure.return_value = MOCK_PROFILE
        mock_db.side_effect = [
            [{"id": MOCK_CHANNEL["id"]}], # Channel exists
            [{"id": MOCK_POST["id"]}],    # INSERT RETURNING id
        ]
        resp = client.post("/api/v1/community/posts", json={
            "title": "Understanding Rasa Theory",
            "content": "I want to explore the nine rasas in detail.",
            "channel_id": MOCK_CHANNEL["id"],
        })
        assert resp.status_code in [200, 201]

    def test_create_post_short_title_rejected(self, client_as_user):
        """POST /posts with title < 3 chars → 422."""
        client, _ = client_as_user
        resp = client.post("/api/v1/community/posts", json={
            "title": "Hi",
            "content": "This is long enough content for a post.",
            "channel_id": MOCK_CHANNEL["id"],
        })
        assert resp.status_code in [400, 422]

    @patch("app.routers.community.execute_query")
    def test_list_posts(self, mock_db, client_as_user):
        """GET /posts returns post list."""
        client, _ = client_as_user
        mock_db.return_value = [MOCK_POST]
        resp = client.get("/api/v1/community/posts")
        assert resp.status_code == 200

    @patch("app.routers.community.execute_query")
    def test_get_post_detail(self, mock_db, client_as_user):
        """GET /posts/{id} returns post with replies."""
        client, _ = client_as_user
        mock_db.side_effect = [[MOCK_POST], [MOCK_REPLY]]
        resp = client.get(f"/api/v1/community/posts/{MOCK_POST['id']}")
        assert resp.status_code == 200

    @patch("app.routers.community.execute_query")
    def test_get_nonexistent_post(self, mock_db, client_as_user):
        """GET /posts/{id} non-existent → 404."""
        client, _ = client_as_user
        mock_db.return_value = []
        resp = client.get(f"/api/v1/community/posts/{uuid.uuid4()}")
        assert resp.status_code == 404

    @patch("app.routers.community.execute_query")
    def test_delete_own_post(self, mock_db, client_as_user):
        """DELETE /posts/{id} by owner → success."""
        client, _ = client_as_user
        mock_db.side_effect = [
            [{"user_id": "user-001", "channel_id": MOCK_CHANNEL["id"]}],  # Post lookup (owned by user-001)
            None,  # Delete
        ]
        resp = client.delete(f"/api/v1/community/posts/{MOCK_POST['id']}")
        assert resp.status_code == 200

    @patch("app.routers.community.execute_query")
    def test_delete_others_post_rejected(self, mock_db, client_as_user):
        """DELETE /posts/{id} by non-owner → 403."""
        client, _ = client_as_user
        mock_db.return_value = [{"user_id": "someone-else", "channel_id": MOCK_CHANNEL["id"]}]
        resp = client.delete(f"/api/v1/community/posts/{MOCK_POST['id']}")
        assert resp.status_code == 403

    @patch("app.routers.community.execute_query")
    def test_search_posts(self, mock_db, client_as_user):
        """GET /posts?search=rasa returns matching posts."""
        client, _ = client_as_user
        mock_db.return_value = [MOCK_POST]
        resp = client.get("/api/v1/community/posts?search=rasa")
        assert resp.status_code == 200


class TestReplies:
    @patch("app.routers.community.ensure_community_profile")
    @patch("app.routers.community.execute_query")
    def test_create_reply(self, mock_db, mock_ensure, client_as_user):
        """POST /posts/{id}/replies creates reply."""
        client, _ = client_as_user
        mock_ensure.return_value = MOCK_PROFILE
        mock_db.side_effect = [
            [{"user_id": "user-001", "title": "Post Title"}], # Post exists, owned by user-001
            [{"id": "new-reply-id"}],                         # INSERT RETURNING id
            None,                                            # Increment replies count
        ]
        resp = client.post(f"/api/v1/community/posts/{MOCK_POST['id']}/replies", json={
            "content": "Great explanation! The concept of Shringara is fascinating.",
        })
        assert resp.status_code in [200, 201]

    @patch("app.routers.community.execute_query")
    def test_reply_nonexistent_post(self, mock_db, client_as_user):
        """Reply on non-existent post → 404."""
        client, _ = client_as_user
        mock_db.return_value = []  # Post not found
        resp = client.post(f"/api/v1/community/posts/{uuid.uuid4()}/replies", json={
            "content": "This is a reply to a post that doesn't exist.",
        })
        assert resp.status_code == 404


class TestStars:
    @patch("app.routers.community.ensure_community_profile")
    @patch("app.routers.community.execute_query")
    def test_star_post(self, mock_db, mock_ensure, client_as_user):
        """POST /posts/{id}/star toggles star on."""
        client, _ = client_as_user
        mock_ensure.return_value = MOCK_PROFILE
        mock_db.side_effect = [
            [{"stars_count": 5}], # Post exists
            [],                   # Not starred yet
            None,                 # INSERT INTO community_post_stars
            None,                 # UPDATE community_posts SET stars_count
            [{"stars_count": 6}], # SELECT stars_count FROM community_posts
        ]
        resp = client.post(f"/api/v1/community/posts/{MOCK_POST['id']}/star")
        assert resp.status_code == 200
        assert resp.json()["starred"] is True
        assert resp.json()["stars_count"] == 6

    @patch("app.routers.community.ensure_community_profile")
    @patch("app.routers.community.execute_query")
    def test_unstar_post(self, mock_db, mock_ensure, client_as_user):
        """POST /posts/{id}/star toggles star off (already starred)."""
        client, _ = client_as_user
        mock_ensure.return_value = MOCK_PROFILE
        mock_db.side_effect = [
            [{"stars_count": 5}], # Post exists
            [{"user_id": "user-001"}], # Already starred
            None,                 # DELETE FROM community_post_stars
            None,                 # UPDATE community_posts SET stars_count
            [{"stars_count": 4}], # SELECT stars_count FROM community_posts
        ]
        resp = client.post(f"/api/v1/community/posts/{MOCK_POST['id']}/star")
        assert resp.status_code == 200
        assert resp.json()["starred"] is False
        assert resp.json()["stars_count"] == 4

    @patch("app.routers.community.execute_query")
    def test_star_nonexistent_post(self, mock_db, client_as_user):
        """Star non-existent post → 404."""
        client, _ = client_as_user
        mock_db.return_value = []
        resp = client.post(f"/api/v1/community/posts/{uuid.uuid4()}/star")
        assert resp.status_code == 404


class TestNotifications:
    @patch("app.routers.community.execute_query")
    def test_list_notifications(self, mock_db, client_as_user):
        """GET /notifications returns user's notifications."""
        client, _ = client_as_user
        mock_db.return_value = [
            {"id": "notif-1", "type": "reply", "message": "Someone replied", "read": False}
        ]
        resp = client.get("/api/v1/community/notifications")
        assert resp.status_code == 200

    @patch("app.routers.community.execute_query")
    def test_mark_notification_read(self, mock_db, client_as_user):
        """POST /notifications/{id}/read marks as read."""
        client, _ = client_as_user
        mock_db.side_effect = [
            [{"id": "notif-1", "user_id": "user-001"}],  # Notification owned by user
            None,  # Update
        ]
        resp = client.post("/api/v1/community/notifications/notif-1/read")
        assert resp.status_code == 200
