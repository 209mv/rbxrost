/**
 * RBXROAST Roblox avatar proxy
 * Deploy this file as a Cloudflare Worker.
 *
 * Request: GET /?userId=123456
 * Returns: Roblox avatar thumbnail image (PNG) with permissive CORS.
 */
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "public, max-age=300"
};

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "GET") {
      return new Response("Method not allowed", {
        status: 405,
        headers: corsHeaders
      });
    }

    const userId = url.searchParams.get("userId") || "";
    if (!/^[0-9]{1,20}$/.test(userId)) {
      return new Response("Invalid Roblox User ID", {
        status: 400,
        headers: corsHeaders
      });
    }

    try {
      // Confirm that this Roblox user exists.
      const userResponse = await fetch(
        `https://users.roblox.com/v1/users/${userId}`,
        { headers: { "User-Agent": "RBXROAST/1.0" } }
      );

      if (!userResponse.ok) {
        return new Response("Roblox user not found", {
          status: userResponse.status === 404 ? 404 : 502,
          headers: corsHeaders
        });
      }

      // Ask Roblox for the current headshot thumbnail.
      const thumbResponse = await fetch(
        `https://thumbnails.roblox.com/v1/users/avatar?userIds=${userId}&size=420x420&format=Png&isCircular=false`,
        { headers: { "User-Agent": "RBXROAST/1.0" } }
      );

      if (!thumbResponse.ok) {
        return new Response("Roblox thumbnail service unavailable", {
          status: 502,
          headers: corsHeaders
        });
      }

      const thumbData = await thumbResponse.json();
      const imageUrl = thumbData?.data?.[0]?.imageUrl;

      if (!imageUrl) {
        return new Response("Roblox has no avatar thumbnail available yet", {
          status: 404,
          headers: corsHeaders
        });
      }

      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        return new Response("Could not retrieve avatar image", {
          status: 502,
          headers: corsHeaders
        });
      }

      const contentType = imageResponse.headers.get("content-type") || "image/png";
      return new Response(imageResponse.body, {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": contentType,
          "X-Content-Type-Options": "nosniff"
        }
      });
    } catch {
      return new Response("Could not reach Roblox services", {
        status: 502,
        headers: corsHeaders
      });
    }
  }
};
