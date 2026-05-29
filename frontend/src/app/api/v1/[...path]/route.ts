import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8000";

async function proxyRequest(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  try {
    const params = await context.params;
    const pathSegments = params.path || [];
    const pathSegment = pathSegments.join("/");
    const searchParams = request.nextUrl.searchParams.toString();
    const url = `${BACKEND_URL}/api/v1/${pathSegment}${searchParams ? `?${searchParams}` : ""}`;

    console.log(`[Proxy] Forwarding ${request.method} request to: ${url}`);

    const headers = new Headers();
    request.headers.forEach((value, key) => {
      // Exclude host and content-encoding to prevent proxy mismatches or compression issues
      if (key.toLowerCase() !== "host" && key.toLowerCase() !== "content-encoding") {
        headers.set(key, value);
      }
    });

    const fetchOptions: RequestInit = {
      method: request.method,
      headers,
    };

    if (request.method !== "GET" && request.method !== "HEAD") {
      try {
        const body = await request.text();
        if (body) {
          fetchOptions.body = body;
        }
      } catch (e) {
        console.warn("[Proxy] Could not read request body:", e);
      }
    }

    const res = await fetch(url, fetchOptions);

    const responseHeaders = new Headers();
    res.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "content-encoding") {
        responseHeaders.set(key, value);
      }
    });

    // Check if this is a streaming response (text/plain from /query/stream)
    const contentType = res.headers.get("content-type") || "";
    const isStreaming = contentType.includes("text/plain") && res.body;

    if (isStreaming) {
      // Forward the raw ReadableStream body directly — no buffering
      responseHeaders.set("Cache-Control", "no-cache");
      responseHeaders.set("X-Accel-Buffering", "no");
      return new NextResponse(res.body, {
        status: res.status,
        headers: responseHeaders,
      });
    }

    // Non-streaming: buffer full response text
    const data = await res.text();

    return new NextResponse(data, {
      status: res.status,
      headers: responseHeaders,
    });
  } catch (error: any) {
    console.error("[Proxy] Connection failed:", error);
    return NextResponse.json(
      { error: "Could not connect to backend service.", details: error.message },
      { status: 502 }
    );
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}

export async function PUT(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(request, context);
}
