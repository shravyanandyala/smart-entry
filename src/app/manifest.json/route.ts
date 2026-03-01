import { NextResponse } from "next/server";

export function GET() {
  const buildingName = process.env.BUILDING_NAME ?? "My Building";
  return NextResponse.json({
    name: buildingName,
    short_name: buildingName,
    description: `Smart entry system for ${buildingName}`,
    start_url: "/resident",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#09090b",
  });
}
