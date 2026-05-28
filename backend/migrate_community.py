"""
Database migration and seed script for the Community Discussions feature.
Creates all necessary tables and inserts seed data.
"""

import psycopg2
from app.core.config import settings

def run_community_migration():
    print("Connecting to database...")
    conn = psycopg2.connect(settings.DATABASE_URL)
    conn.autocommit = True

    try:
        with conn.cursor() as cur:
            # Drop existing community tables to guarantee clean migrations
            print("Dropping old community tables (if any)...")
            cur.execute("""
                DROP TABLE IF EXISTS community_notifications CASCADE;
                DROP TABLE IF EXISTS community_chat_messages CASCADE;
                DROP TABLE IF EXISTS community_reply_stars CASCADE;
                DROP TABLE IF EXISTS community_post_stars CASCADE;
                DROP TABLE IF EXISTS community_replies CASCADE;
                DROP TABLE IF EXISTS community_posts CASCADE;
                DROP TABLE IF EXISTS community_channels CASCADE;
                DROP TABLE IF EXISTS community_profiles CASCADE;
            """)

            # 1. Create Profiles Table (Linked to auth.users if possible, otherwise independent fallback)
            print("Creating community_profiles table...")
            cur.execute("""
                CREATE TABLE community_profiles (
                    id UUID PRIMARY KEY,
                    username TEXT UNIQUE NOT NULL,
                    display_name TEXT NOT NULL,
                    avatar_url TEXT,
                    role TEXT DEFAULT 'member',
                    created_at TIMESTAMPTZ DEFAULT now()
                );
            """)

            # 2. Create Channels Table
            print("Creating community_channels table...")
            cur.execute("""
                CREATE TABLE community_channels (
                    id TEXT PRIMARY KEY,
                    name TEXT UNIQUE NOT NULL,
                    description TEXT,
                    created_at TIMESTAMPTZ DEFAULT now()
                );
            """)

            # 3. Create Posts Table
            print("Creating community_posts table...")
            cur.execute("""
                CREATE TABLE community_posts (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    channel_id TEXT REFERENCES community_channels(id) ON DELETE CASCADE,
                    user_id UUID REFERENCES community_profiles(id) ON DELETE CASCADE,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    media_urls TEXT[] DEFAULT '{}',
                    hashtags TEXT[] DEFAULT '{}',
                    stars_count INTEGER DEFAULT 0,
                    replies_count INTEGER DEFAULT 0,
                    best_answer_id UUID, -- Will link to community_replies later
                    created_at TIMESTAMPTZ DEFAULT now(),
                    updated_at TIMESTAMPTZ DEFAULT now()
                );
            """)

            # 4. Create Replies Table (Supports threaded replies)
            print("Creating community_replies table...")
            cur.execute("""
                CREATE TABLE community_replies (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    post_id UUID REFERENCES community_posts(id) ON DELETE CASCADE,
                    user_id UUID REFERENCES community_profiles(id) ON DELETE CASCADE,
                    parent_reply_id UUID REFERENCES community_replies(id) ON DELETE CASCADE,
                    content TEXT NOT NULL,
                    stars_count INTEGER DEFAULT 0,
                    is_best BOOLEAN DEFAULT false,
                    created_at TIMESTAMPTZ DEFAULT now(),
                    updated_at TIMESTAMPTZ DEFAULT now()
                );
            """)

            # 5. Add foreign key constraint for best_answer_id to community_posts
            print("Adding foreign key constraint for best_answer_id...")
            cur.execute("""
                ALTER TABLE community_posts 
                ADD CONSTRAINT fk_posts_best_reply 
                FOREIGN KEY (best_answer_id) 
                REFERENCES community_replies(id) 
                ON DELETE SET NULL;
            """)

            # 6. Create StarredPosts Table
            print("Creating community_post_stars table...")
            cur.execute("""
                CREATE TABLE community_post_stars (
                    user_id UUID REFERENCES community_profiles(id) ON DELETE CASCADE,
                    post_id UUID REFERENCES community_posts(id) ON DELETE CASCADE,
                    PRIMARY KEY (user_id, post_id)
                );
            """)

            # 7. Create StarredReplies Table
            print("Creating community_reply_stars table...")
            cur.execute("""
                CREATE TABLE community_reply_stars (
                    user_id UUID REFERENCES community_profiles(id) ON DELETE CASCADE,
                    reply_id UUID REFERENCES community_replies(id) ON DELETE CASCADE,
                    PRIMARY KEY (user_id, reply_id)
                );
            """)

            # 8. Create ChatMessages Table
            print("Creating community_chat_messages table...")
            cur.execute("""
                CREATE TABLE community_chat_messages (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    room_id TEXT NOT NULL,
                    user_id UUID REFERENCES community_profiles(id) ON DELETE CASCADE,
                    message TEXT NOT NULL,
                    created_at TIMESTAMPTZ DEFAULT now()
                );
            """)

            # 9. Create Notifications Table
            print("Creating community_notifications table...")
            cur.execute("""
                CREATE TABLE community_notifications (
                    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                    user_id UUID REFERENCES community_profiles(id) ON DELETE CASCADE,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    link TEXT,
                    is_read BOOLEAN DEFAULT false,
                    created_at TIMESTAMPTZ DEFAULT now()
                );
            """)

            # Seed default channels
            print("Seeding community_channels...")
            channels = [
                ("bharatanatyam", "Bharatanatyam", "Discussions, theory, mudras, and practice tips for Bharatanatyam."),
                ("kuchipudi", "Kuchipudi", "Explore the expressions, footwork, and techniques of Kuchipudi dance."),
                ("kathak", "Kathak", "Kathak chakkars, tatkar footwork, padhant, and performance discussions."),
                ("mudras", "Mudras", "Detailed discussions on Single Hand (Asamyuta) and Double Hand (Samyuta) Mudras."),
                ("theory", "Theory", "Sanskrit texts, Natya Shastra chapters, Abhinaya Darpana, and historic references."),
                ("practice-tips", "Practice Tips", "Daily warmups, endurance training, foot care, and keeping rhythm (Tala)."),
                ("costume-makeup", "Costume & Makeup", "Ghungroo care, classical jewelry, saree draping, and stage makeup tips."),
                ("competitions-events", "Competitions & Events", "Local and national classical dance festivals, sabhas, workshops, and contests."),
                ("beginner-help", "Beginner Help", "A welcoming space for anyone starting their classical dance journey.")
            ]
            for cid, name, desc in channels:
                cur.execute("""
                    INSERT INTO community_channels (id, name, description)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;
                """, (cid, name, desc))

            # Seed a few dummy community profiles so the space feels naturally populated
            print("Seeding default community_profiles...")
            dummy_users = [
                ("11111111-1111-1111-1111-111111111111", "dance_guru", "Rukmini Devi", "https://api.dicebear.com/7.x/adventurer/svg?seed=guru", "expert"),
                ("22222222-2222-2222-2222-222222222222", "kathak_explorer", "Anuj Mishra", "https://api.dicebear.com/7.x/adventurer/svg?seed=explorer", "member"),
                ("33333333-3333-3333-3333-333333333333", "mudra_master", "Sujata Reddy", "https://api.dicebear.com/7.x/adventurer/svg?seed=master", "moderator"),
                ("44444444-4444-4444-4444-444444444444", "footwork_beginner", "Sneha Rao", "https://api.dicebear.com/7.x/adventurer/svg?seed=beginner", "member")
            ]
            for uid, username, display_name, avatar_url, role in dummy_users:
                cur.execute("""
                    INSERT INTO community_profiles (id, username, display_name, avatar_url, role)
                    VALUES (%s, %s, %s, %s, %s)
                    ON CONFLICT (id) DO NOTHING;
                """, (uid, username, display_name, avatar_url, role))

            # Seed some realistic conversations
            print("Seeding initial community posts and replies...")
            
            # Post 1
            cur.execute("""
                INSERT INTO community_posts (id, channel_id, user_id, title, content, hashtags)
                VALUES (
                    '91111111-1111-1111-1111-111111111111', 
                    'practice-tips', 
                    '44444444-4444-4444-4444-444444444444', 
                    'My feet hurt after Araimandi practice, any tips?', 
                    'Hi everyone! I just started learning Bharatanatyam last month, and my thighs and feet are absolutely killing me after doing Araimandi for more than 10 minutes. Is this normal? Do you have any tips on correct posture or exercises to build endurance?',
                    ARRAY['araimandi', 'beginner', 'practice']
                ) RETURNING id;
            """)
            post1_id = cur.fetchone()[0]

            # Reply 1 (Guru)
            cur.execute("""
                INSERT INTO community_replies (id, post_id, user_id, content, stars_count)
                VALUES (
                    '81111111-1111-1111-1111-111111111111', 
                    %s, 
                    '11111111-1111-1111-1111-111111111111', 
                    'Welcome to the beautiful journey of Bharatanatyam! Yes, this is completely normal. Araimandi engages muscle groups (quadriceps, calves, and core) that we rarely use in daily life. 1. Check your posture: ensure your torso is straight and not leaning forward. 2. Feet alignment: your heels should touch and toes point outward at a 180-degree angle. 3. Warm-up and cool-down are critical. Try doing butterfly stretches and deep squats daily to build flexibility.',
                    5
                ) RETURNING id;
            """, (post1_id,))
            reply1_id = cur.fetchone()[0]

            # Nested Reply to Reply 1
            cur.execute("""
                INSERT INTO community_replies (post_id, user_id, parent_reply_id, content)
                VALUES (
                    %s, 
                    '44444444-4444-4444-4444-444444444444', 
                    %s, 
                    'Thank you so much, Rukmini Devi! I was indeed leaning forward to compensate for the weight. I will focus on keeping my back straight and will definitely add deep squats to my routine!'
                );
            """, (post1_id, reply1_id))

            # Mark Best Answer
            cur.execute("""
                UPDATE community_posts 
                SET best_answer_id = %s, replies_count = 2, stars_count = 4
                WHERE id = %s;
            """, (reply1_id, post1_id))

            # Post 2
            cur.execute("""
                INSERT INTO community_posts (id, channel_id, user_id, title, content, hashtags)
                VALUES (
                    '92222222-2222-2222-2222-222222222222', 
                    'kathak', 
                    '22222222-2222-2222-2222-222222222222', 
                    'How do you improve balance and spot during fast chakkars?', 
                    'I am working on a Kathak tarana, but when doing 9 consecutive chakkars (turns), I get incredibly dizzy and lose my spot. How do professional dancers maintain perfect balance and speed? Any specific drills?',
                    ARRAY['kathak', 'chakkars', 'technique']
                ) RETURNING id;
            """)
            post2_id = cur.fetchone()[0]

            # Reply to Post 2
            cur.execute("""
                INSERT INTO community_replies (id, post_id, user_id, content, stars_count)
                VALUES (
                    '82222222-2222-2222-2222-222222222222', 
                    %s, 
                    '11111111-1111-1111-1111-111111111111', 
                    'In Kathak, spotting (keeping your gaze fixed on one point as long as possible before snapping the head around) is vital. Make sure your feet are fully engaged on the heel pivot, and do not let your arms fly wild—they must hold a strong stance to act as a center of gravity. Practice turning slowly: 1 chakkar, stop, hold balance. Then 3, then 5.',
                    3
                ) RETURNING id;
            """, (post2_id,))
            
            cur.execute("""
                UPDATE community_posts 
                SET replies_count = 1, stars_count = 8
                WHERE id = %s;
            """, (post2_id,))

            print("✅ Community migrations and seeding completed successfully!")

    except Exception as e:
        print(f"❌ Migration failed: {e}")
        raise
    finally:
        conn.close()

if __name__ == "__main__":
    run_community_migration()
