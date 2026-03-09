import { NextRequest, NextResponse } from "next/server";
import { Client } from "@microsoft/microsoft-graph-client";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error) {
    return NextResponse.redirect(
      new URL(`/?outlook_error=${encodeURIComponent(error)}`, request.url)
    );
  }

  if (!code) {
    return NextResponse.redirect(new URL("/?outlook_error=no_code", request.url));
  }

  const clientId = process.env.AZURE_CLIENT_ID;
  const clientSecret = process.env.AZURE_CLIENT_SECRET;
  const tenantId = process.env.AZURE_TENANT_ID || "common";
  const redirectUri = process.env.NEXTAUTH_URL
    ? `${process.env.NEXTAUTH_URL}/api/outlook/callback`
    : "http://localhost:3000/api/outlook/callback";

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/?outlook_error=config", request.url));
  }

  const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
    scope: "https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/Mail.ReadWrite https://graph.microsoft.com/User.Read",
  });

  const tokenRes = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  const tokenData = await tokenRes.json();
  if (tokenData.error) {
    return NextResponse.redirect(
      new URL(`/?outlook_error=${encodeURIComponent(tokenData.error_description || tokenData.error)}`, request.url)
    );
  }

  const redirect = new URL("/studio", request.url);
  redirect.searchParams.set("outlook_token", tokenData.access_token);
  if (tokenData.refresh_token) {
    redirect.searchParams.set("outlook_refresh", tokenData.refresh_token);
  }

  return NextResponse.redirect(redirect.toString());
}
