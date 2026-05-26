import { NextResponse } from "next/server";

export async function GET() {
  const supabaseUrl = "https://psiqczkehwpmdlfzoifq.supabase.co";
  const serviceRoleKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBzaXFjemtlaHdwbWRsZnpvaWZxIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3Nzg4MjA0MiwiZXhwIjoyMDkzNDU4MDQyfQ.lmj7cwCg4BcUP61T1oD2m_2eyI0MDkZT5U0Dl7MC0g0";
  const email = "aenugukeerthanareddy@gmail.com";
  const password = "Reddy@0908";

  try {
    // 1. Try to create the user
    const createRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: "POST",
      headers: {
        "apikey": serviceRoleKey,
        "Authorization": `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        app_metadata: {
          role: "super_admin"
        },
        user_metadata: {
          name: "Keerthana Reddy"
        }
      })
    });

    const createData = await createRes.json();

    if (createRes.ok) {
      return NextResponse.json({
        status: "success",
        message: "User created successfully",
        data: createData
      });
    }

    // 2. If user already exists (422), find the user and update the role
    if (createRes.status === 422 || (createData.message && createData.message.includes("already exists"))) {
      // Fetch user list
      const listRes = await fetch(`${supabaseUrl}/auth/v1/admin/users?per_page=1000`, {
        method: "GET",
        headers: {
          "apikey": serviceRoleKey,
          "Authorization": `Bearer ${serviceRoleKey}`,
        }
      });
      const listData = await listRes.json();
      
      const targetUser = listData.users?.find((u: any) => u.email === email);
      if (targetUser) {
        const updateRes = await fetch(`${supabaseUrl}/auth/v1/admin/users/${targetUser.id}`, {
          method: "PUT",
          headers: {
            "apikey": serviceRoleKey,
            "Authorization": `Bearer ${serviceRoleKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            password,
            email_confirm: true,
            app_metadata: {
              role: "super_admin"
            }
          })
        });

        const updateData = await updateRes.json();
        if (updateRes.ok) {
          return NextResponse.json({
            status: "success",
            message: "Existing user promoted to super_admin and password updated",
            data: updateData
          });
        }
        return NextResponse.json({ status: "error", message: "Failed to update existing user", error: updateData }, { status: 400 });
      }
      return NextResponse.json({ status: "error", message: "User exists but was not found in user list" }, { status: 404 });
    }

    return NextResponse.json({ status: "error", message: "Failed to create user", error: createData }, { status: createRes.status });
  } catch (error: any) {
    return NextResponse.json({ status: "error", message: error.message }, { status: 500 });
  }
}
