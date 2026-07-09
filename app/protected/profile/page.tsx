import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/profile-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/auth/login");
  }

  const initialName =
    typeof user.user_metadata?.name === "string" ? user.user_metadata.name : "";
  const initialUsername =
    typeof user.user_metadata?.username === "string"
      ? user.user_metadata.username
      : "";

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your basic account information.
        </p>
      </div>

      <ProfileForm
        email={user.email ?? ""}
        initialName={initialName}
        initialUsername={initialUsername}
      />

      <Card>
        <CardHeader>
          <CardTitle>Current values</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">Name:</span>{" "}
            {initialName || "-"}
          </p>
          <p>
            <span className="font-medium text-foreground">Username:</span>{" "}
            {initialUsername || "-"}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
