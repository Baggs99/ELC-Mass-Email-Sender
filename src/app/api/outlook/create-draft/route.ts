import { NextRequest, NextResponse } from "next/server";
import { Client } from "@microsoft/microsoft-graph-client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { accessToken, to, subject, body: emailBody } = body;

    if (!accessToken || !to || !subject || !emailBody) {
      return NextResponse.json(
        { error: "Access token, to, subject, and body are required" },
        { status: 400 }
      );
    }

    const client = Client.init({
      authProvider: (done) => done(null, accessToken),
    });

    const message = {
      subject,
      body: {
        contentType: "Text",
        content: emailBody,
      },
      toRecipients: [
        {
          emailAddress: {
            address: to,
          },
        },
      ],
    };

    await client.api("/me/messages").post(message);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error creating Outlook draft:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create draft",
      },
      { status: 500 }
    );
  }
}
