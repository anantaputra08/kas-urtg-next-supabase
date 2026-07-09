import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const revalidate = 0;

export async function GET() {
  try {
    const supabase = await createClient();
    
    // Perform a lightweight query to keep Supabase project active
    const { data, error } = await supabase
      .from("roles")
      .select("id")
      .limit(1);

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      message: "Supabase database pinged successfully to prevent auto-pause.",
    });
  } catch (error: any) {
    console.error("Supabase keep-alive ping failed:", error);
    return NextResponse.json(
      {
        success: false,
        timestamp: new Date().toISOString(),
        error: error.message || "Unknown database connection error.",
      },
      { status: 500 }
    );
  }
}
