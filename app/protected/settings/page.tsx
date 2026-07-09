import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Placeholder page for app configuration and user preferences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Settings section</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Add notification, security, and workspace settings here.
        </CardContent>
      </Card>
    </div>
  );
}
