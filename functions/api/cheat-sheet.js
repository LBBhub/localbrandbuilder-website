/**
 * Cloudflare Pages Function: /api/cheat-sheet
 *
 * Handles the cheat sheet lead magnet form submission.
 * Creates a contact in HighLevel with the "cheat-sheet" tag
 * and returns the download URL.
 *
 * Environment variables (set in Cloudflare dashboard):
 *   HIGHLEVEL_LBB_TOKEN  - HighLevel sub-account API token
 *   HIGHLEVEL_LOCATION_ID - HighLevel location ID
 */

export async function onRequestPost(context) {
  const { request, env } = context;

  // CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': 'https://localbrandbuilder.com',
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  try {
    // Parse form data
    const contentType = request.headers.get('Content-Type') || '';
    let firstName, email, businessName;

    if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      firstName = formData.get('first_name')?.toString().trim();
      email = formData.get('email')?.toString().trim();
      businessName = formData.get('business_name')?.toString().trim() || '';
    } else if (contentType.includes('application/json')) {
      const body = await request.json();
      firstName = body.first_name?.trim();
      email = body.email?.trim();
      businessName = body.business_name?.trim() || '';
    } else {
      return new Response(JSON.stringify({ error: 'Unsupported content type' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Validate required fields
    if (!firstName || !email) {
      return new Response(JSON.stringify({ error: 'First name and email are required.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Basic email validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'Please enter a valid email address.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Create contact in HighLevel
    const token = env.HIGHLEVEL_LBB_TOKEN;
    const locationId = env.HIGHLEVEL_LOCATION_ID;

    if (!token || !locationId) {
      console.error('Missing HIGHLEVEL_LBB_TOKEN or HIGHLEVEL_LOCATION_ID env vars');
      return new Response(JSON.stringify({ error: 'Server configuration error.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const contactPayload = {
      locationId,
      firstName,
      email,
      companyName: businessName || undefined,
      tags: ['cheat-sheet', 'lead-magnet', 'website'],
      source: 'website-cheat-sheet-form',
    };

    const ghlResponse = await fetch('https://services.leadconnectorhq.com/contacts/', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Version': '2021-07-28',
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(contactPayload),
    });

    const ghlResult = await ghlResponse.json();

    if (!ghlResponse.ok) {
      console.error('HighLevel API error:', JSON.stringify(ghlResult));
      // Still show success to the user (don't leak API errors)
      // but log it for debugging
    }

    // Return success (the cheat sheet delivery happens via HighLevel workflow)
    return new Response(JSON.stringify({
      success: true,
      message: 'Check your email for the AI Cheat Sheet.',
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });

  } catch (err) {
    console.error('Form handler error:', err);
    return new Response(JSON.stringify({ error: 'Something went wrong. Please try again.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
}

// Handle CORS preflight
export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': 'https://localbrandbuilder.com',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    },
  });
}
