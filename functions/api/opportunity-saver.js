/**
 * Cloudflare Pages Function: /api/opportunity-saver
 *
 * Handles the Opportunity Saver signup form.
 * Creates/upserts a contact in HighLevel, adds tags via the
 * dedicated Add Tags endpoint, and stores A2P consent proof.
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
    // --- Parse form data ---
    const contentType = request.headers.get('Content-Type') || '';
    let firstName, lastName, email, phone, consentTimestamp, consentText, marketingConsentTimestamp, marketingConsentText;

    if (
      contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data')
    ) {
      const fd = await request.formData();
      firstName = fd.get('first_name')?.toString().trim();
      lastName = fd.get('last_name')?.toString().trim();
      email = fd.get('email')?.toString().trim();
      phone = fd.get('phone')?.toString().trim();
      consentTimestamp = fd.get('consent_timestamp')?.toString().trim();
      consentText = fd.get('consent_text')?.toString().trim();
      marketingConsentTimestamp = fd.get('marketing_consent_timestamp')?.toString().trim();
      marketingConsentText = fd.get('marketing_consent_text')?.toString().trim();
    } else if (contentType.includes('application/json')) {
      const body = await request.json();
      firstName = body.first_name?.trim();
      lastName = body.last_name?.trim();
      email = body.email?.trim();
      phone = body.phone?.trim();
      consentTimestamp = body.consent_timestamp?.trim();
      consentText = body.consent_text?.trim();
      marketingConsentTimestamp = body.marketing_consent_timestamp?.trim();
      marketingConsentText = body.marketing_consent_text?.trim();
    } else {
      return new Response(
        JSON.stringify({ error: 'Unsupported content type' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // --- Validate required fields ---
    if (!firstName || !lastName || !email || !phone) {
      return new Response(
        JSON.stringify({ error: 'All fields are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(
        JSON.stringify({ error: 'Please enter a valid email address.' }),
        { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    if (!consentTimestamp || !consentText) {
      // SMS consent not given - still allow signup, just skip consent fields
      consentTimestamp = '';
      consentText = '';
    }

    // --- Check env ---
    const token = env.HIGHLEVEL_LBB_TOKEN;
    const locationId = env.HIGHLEVEL_LOCATION_ID;

    if (!token || !locationId) {
      console.error('Missing HIGHLEVEL_LBB_TOKEN or HIGHLEVEL_LOCATION_ID env vars');
      return new Response(
        JSON.stringify({ error: 'Server configuration error.' }),
        { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
      );
    }

    // Capture IP for consent proof (Cloudflare provides this header)
    const ip = request.headers.get('CF-Connecting-IP') || '';

    // --- 1. Create / upsert contact (no tags in payload) ---
    const contactPayload = {
      locationId,
      firstName,
      lastName,
      email,
      phone,
      source: 'website-opportunity-saver-form',
    };

    // Only write service consent custom fields when consent was given
    if (consentTimestamp && consentText) {
      contactPayload.customFields = [
        { key: 'sms_consent_date', field_value: consentTimestamp },
        { key: 'sms_consent_source', field_value: 'https://localbrandbuilder.com/opportunity-saver' },
        { key: 'sms_consent_text', field_value: consentText },
        { key: 'sms_consent_method', field_value: 'checkbox' },
        { key: 'sms_consent_ip', field_value: ip },
      ];
    }

    // Add marketing consent fields if the optional checkbox was checked
    if (marketingConsentTimestamp && marketingConsentText) {
      const mktFields = [
        { key: 'sms_marketing_consent_date', field_value: marketingConsentTimestamp },
        { key: 'sms_marketing_consent_source', field_value: 'https://localbrandbuilder.com/opportunity-saver' },
        { key: 'sms_marketing_consent_text', field_value: marketingConsentText },
        { key: 'sms_marketing_consent_method', field_value: 'checkbox' },
      ];
      contactPayload.customFields = [...(contactPayload.customFields || []), ...mktFields];
    }

    const upsertRes = await fetch(`${GHL_BASE}/contacts/upsert`, {
      method: 'POST',
      headers: ghlHeaders(token),
      body: JSON.stringify(contactPayload),
    });

    const upsertResult = await upsertRes.json();

    if (!upsertRes.ok) {
      console.error('HighLevel upsert error:', JSON.stringify(upsertResult));
      // Still show success to user; log for debugging
    }

    const contactId = upsertResult?.contact?.id;

    // --- 2. Add tags via dedicated endpoint ---
    if (contactId) {
      try {
        const tags = ['opportunity-saver', 'free-trial', 'website'];
        if (marketingConsentTimestamp && marketingConsentText) {
          tags.push('marketing-consent');
        }
        await fetch(`${GHL_BASE}/contacts/${contactId}/tags`, {
          method: 'POST',
          headers: ghlHeaders(token),
          body: JSON.stringify({ tags }),
        });
      } catch (tagErr) {
        console.error('Add tags error:', tagErr);
      }
    }

    // --- 3. Return success ---
    return new Response(
      JSON.stringify({
        success: true,
        message: 'You are signed up! Redirecting to complete your free trial.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  } catch (err) {
    console.error('opportunity-saver handler error:', err);
    return new Response(
      JSON.stringify({ error: 'Something went wrong. Please try again.' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
    );
  }
}

// CORS preflight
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
