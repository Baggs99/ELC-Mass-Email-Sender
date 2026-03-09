import { NextResponse } from "next/server";
import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SEGMENTS = [
  {
    name: "Education policy faculty and centers",
    description: "Professors and research centers focused on education policy",
  },
  {
    name: "Comparative education scholars",
    description: "Researchers in international and comparative education",
  },
  {
    name: "AI in education researchers",
    description: "Scholars and practitioners in AI and edtech",
  },
  {
    name: "Neurodiversity and special education leaders",
    description: "Leaders in inclusive and special education",
  },
  {
    name: "Cross-sector K-12 nonprofit leaders",
    description: "Nonprofit and systems-change leaders in K-12",
  },
  {
    name: "Teacher leadership and educator development",
    description: "Organizations focused on educator development",
  },
];

export async function GET() {
  return NextResponse.json({
    segments: SEGMENTS,
    message:
      "Use these segments to guide manual research. Future versions may generate lead suggestions via AI.",
  });
}
