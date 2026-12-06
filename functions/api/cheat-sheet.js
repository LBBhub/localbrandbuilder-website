/**
 * Cloudflare Pages Function: /api/cheat-sheet
 *
 * Handles the cheat sheet lead magnet form submission.
 * Creates/upserts a contact in HighLevel, adds tags via the
 * dedicated Add Tags endpoint (not in the upsert payload),
 * and stores A2P consent proof when a phone number is provided.
 *
 * Environment variables (set in Cloudflare dashboard):
 *   HIGHLEVEL_LBB_TOKEN   - HighLevel sub-account API token
 *   HIGHLEVEL_LOCATION_ID - HighLevel location ID
 */

const GHL_BASE = 'https://services.leadconnectorhq.com';

function ghlHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Version: '2021-07-28',
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const corsHeaders = {
    'Access-Control-Allow-Origin': 'https://localbrandbuilder.com',
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  try {
    // Parse form data
    const contentType = request.headers.get('Content-Type') || '';
    let firstName, email, businessName, phone, consentTimestamp, consentText;

    if (
      contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data')
    ) {
      const fd = await request.formData();
      firstName = fd.get('first_name')?.toString().trim();
      email = fd.get('email')?.toString().trim();
      businessName = fd.get('business_name')?.toString().trim() || '';
      phone = fd.get('phone')?.toString().trim() || '';
      consentTimestamp = fd.get('consent_timestamp')?.toString().trim() || '';
      consentText = fd.get('consent_text')?.toString().trim() || '';
    } else if (contentType.includes('application/json')) {
      const body = await request.json();
      firstName = body.first_name?.trim();
      email = body.email?.trim();
      businessName = body.business_name?.trim() || '';
      phone = body.phone?.trim() || '';
      consentTimestamp = body.consent_timestamp?.trim() || '';
      consentText = body.consent_text?.trim() || '';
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

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'Please enter a valid email address.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // If phone is provided, consent is required
    if (phone && (!consentTimestamp || !consentText)) {
      return new Response(
        JSON.stringify({ error: 'SMS consent is required when providing a phone number.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    const token = env.HIGHLEVEL_LBB_TOKEN;
    const locationId = env.HIGHLEVEL_LOCATION_ID;

    if (!token || !locationId) {
      console.error('Missing HIGHLEVEL_LBB_TOKEN or HIGHLEVEL_LOCATION_ID env vars');
      return new Response(JSON.stringify({ error: 'Server configuration error.' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Capture IP for consent proof
    const ip = request.headers.get('CF-Connecting-IP') || '';

    // --- 1. Upsert contact (NO tags in payload) ---
    const contactPayload = {
      locationId,
      firstName,
      email,
      companyName: businessName || undefined,
      source: 'website-cheat-sheet-form',
    };

    // Add phone + consent custom fields only when phone is provided
    if (phone) {
      contactPayload.phone = phone;
      contactPayload.customFields = [
        { key: 'sms_consent_date', field_value: consentTimestamp },
        { key: 'sms_consent_source', field_value: 'https://localbrandbuilder.com/cheat-sheet' },
        { key: 'sms_consent_text', field_value: consentText },
        { key: 'sms_consent_method', field_value: 'checkbox' },
        { key: 'sms_consent_ip', field_value: ip },
      ];
    }

    const upsertRes = await fetch(`${GHL_BASE}/contacts/upsert`, {
      method: 'POST',
      headers: ghlHeaders(token),
      body: JSON.stringify(contactPayload),
    });

    const upsertResult = await upsertRes.json();

    if (!upsertRes.ok) {
      console.error('HighLevel upsert error:', JSON.stringify(upsertResult));
    }

    const contactId = upsertResult?.contact?.id;

    // --- 2. Add tags via dedicated endpoint ---
    if (contactId) {
      try {
        await fetch(`${GHL_BASE}/contacts/${contactId}/tags`, {
          method: 'POST',
          headers: ghlHeaders(token),
          body: JSON.stringify({ tags: ['cheat-sheet', 'lead-magnet', 'website'] }),
        });
      } catch (tagErr) {
        console.error('Add tags error:', tagErr);
      }
    }

    // --- 3. Return success ---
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
