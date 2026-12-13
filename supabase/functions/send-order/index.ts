import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface OrderData {
  customer_name: string;
  phone: string;
  phone_mechutenet?: string;
  email?: string | null;
  notes?: string | null;
  event_date: string;
  day_of_week?: string;
  address?: string;
  dress_color?: string;
  payment_method?: string;
  items: string;
  created_at: string;
}

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const clip = (value: unknown, max: number): string => String(value ?? '').slice(0, max);

const safeImageUrl = (value: unknown): string => {
  const url = String(value ?? '').trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(url) ? escapeHtml(url) : '';
};

const badRequest = (message: string) =>
  new Response(JSON.stringify({ error: message }), {
    status: 400,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });

const paymentMethodLabels: Record<string, string> = {
  'cash': 'מזומן',
  'bit': 'ביט',
  'credit': 'אשראי',
  'transfer': 'העברה בנקאית'
};

async function sendEmail(subject: string, html: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) throw new Error('Missing RESEND_API_KEY');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: "בוקט הזמנות <orders@bouquet-flowers.co.il>",
      to: ["r0527614436@gmail.com"],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Resend error: ${res.status} ${text}`);
  }

  return await res.json();
}

async function sendEmailToCustomer(toEmail: string, subject: string, html: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey) throw new Error('Missing RESEND_API_KEY');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: "בוקט עיצוב אירועים <noreply@bouquet-flowers.co.il>",
      to: [toEmail],
      subject,
      html,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Resend customer email error: ${res.status} ${text}`);
  }

  return await res.json();
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const orderData: OrderData = await req.json().catch(() => null);
    if (!orderData || typeof orderData !== 'object') return badRequest('Invalid request body');

    let items: any[];
    try {
      items = typeof orderData.items === 'string' ? JSON.parse(orderData.items) : orderData.items;
    } catch {
      return badRequest('Invalid items');
    }
    if (!Array.isArray(items) || items.length === 0 || items.length > 100) return badRequest('Invalid items');
    if (typeof orderData.customer_name !== 'string' || !orderData.customer_name.trim()) return badRequest('Missing customer name');
    if (typeof orderData.phone !== 'string' || !orderData.phone.trim()) return badRequest('Missing phone');
    if (typeof orderData.event_date !== 'string' || !orderData.event_date) return badRequest('Missing event date');

    orderData.customer_name = clip(orderData.customer_name, 100);
    orderData.phone = clip(orderData.phone, 30);
    orderData.phone_mechutenet = clip(orderData.phone_mechutenet, 30);
    orderData.address = clip(orderData.address, 300);
    orderData.dress_color = clip(orderData.dress_color, 100);
    orderData.day_of_week = clip(orderData.day_of_week, 30);
    orderData.payment_method = clip(orderData.payment_method, 30);
    orderData.notes = clip(orderData.notes, 2000);
    orderData.event_date = clip(orderData.event_date, 40);
    orderData.created_at = clip(orderData.created_at, 40);
    const customerEmail = clip(orderData.email, 255).trim();
    const customerEmailValid = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(customerEmail);

    // Never log customer details: logs outlive the request.
    console.log('Order received:', { itemCount: items.length });

    // Send to Google Apps Script for Google Calendar integration
    const googleAppsScriptUrl = 'https://script.google.com/macros/s/AKfycbyQJSmftXDBOZOpgY7ZEr4EKn55mUPP2nRv_rdDIbykffOaOTwO-eGOzR71PjgifXqNaw/exec';
    try {
      // Event title = model names (e.g. "דגם 101, דגם 102")
      const eventTitle = items.map((item: any) => `דגם ${item.title}`).join(', ');
      
      // Extract date in YYYY-MM-DD format for Google Calendar
      const eventDateOnly = orderData.event_date.split('T')[0];
      
      const calendarPayload = {
        event_date: eventDateOnly,
        event_title: eventTitle,
        customer_name: orderData.customer_name,
        phone: orderData.phone,
        phone_mechutenet: orderData.phone_mechutenet || '',
        address: orderData.address || '',
        dress_color: orderData.dress_color || ''
      };

      console.log('Sending order to calendar integration');
      
      const gasResponse = await fetch(googleAppsScriptUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(calendarPayload),
      });

      if (gasResponse.ok) {
        await gasResponse.text();
        console.log('Calendar integration responded OK');
      } else {
        console.error('Calendar integration failed with status', gasResponse.status);
      }
    } catch (gasError) {
      console.error('Error sending to Google Apps Script:', gasError);
      // Don't fail the order if calendar integration fails
    }

    // Create email content - subject includes customer name
    const subject = `הזמנה חדשה - ${orderData.customer_name.replace(/[\r\n]+/g, ' ')} - בוקט`;

    // Everything below is placed into HTML emails: use only the escaped copies.
    const safe = {
      customer_name: escapeHtml(orderData.customer_name),
      phone: escapeHtml(orderData.phone),
      phone_mechutenet: escapeHtml(orderData.phone_mechutenet),
      address: escapeHtml(orderData.address),
      dress_color: escapeHtml(orderData.dress_color),
      day_of_week: escapeHtml(orderData.day_of_week),
      payment_method: escapeHtml(orderData.payment_method),
      notes: escapeHtml(orderData.notes).replace(/\r?\n/g, '<br>'),
      event_date: orderData.event_date,
      created_at: orderData.created_at,
    };
    const safeItems = items.map((item: any) => ({
      id: encodeURIComponent(clip(item?.id, 100)),
      title: escapeHtml(clip(item?.title, 200)),
      quantity: escapeHtml(clip(item?.quantity, 10)),
      price: escapeHtml(clip(item?.price, 50)),
      image_url: safeImageUrl(item?.image_url),
    }));
    
    // Build catalog URL for linking items
    const siteUrl = 'https://bouquet.lovable.app';
    
    const itemsHtml = safeItems.map((item: any) => `
      <div style="border: 1px solid #e0e0e0; border-radius: 8px; padding: 15px; margin-bottom: 15px; background: #fafafa; direction: rtl; text-align: right;">
        <table style="width: 100%; direction: rtl;">
          <tr>
            <td style="vertical-align: top; padding-left: 15px; text-align: right;">
              <h3 style="margin: 0 0 10px 0; color: #314020; text-align: right;">דגם ${item.title}</h3>
              <p style="margin: 5px 0; color: #666; text-align: right;">כמות: ${item.quantity}</p>
              <a href="${siteUrl}/catalog?item=${item.id}" target="_blank" style="color: #314020; text-decoration: underline; font-size: 12px;">צפה בפריט</a>
            </td>
            <td style="width: 120px; vertical-align: top;">
              <a href="${siteUrl}/catalog?item=${item.id}" target="_blank" style="display: block; cursor: pointer;">
                <img src="${item.image_url}" alt="${item.title}" style="width: 100px; height: 130px; object-fit: cover; border-radius: 8px; border: 2px solid #314020;">
              </a>
            </td>
          </tr>
        </table>
      </div>
    `).join('');

    const emailContent = `
      <!DOCTYPE html>
      <html dir="rtl" lang="he">
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 20px; direction: rtl; text-align: right; }
          .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
          .header { background: #314020; color: white; padding: 25px; text-align: center; }
          .header h1 { margin: 0; font-size: 24px; }
          .content { padding: 25px; text-align: right; }
          .info-box { background: #f8fbf4; border-radius: 8px; padding: 20px; margin-bottom: 20px; direction: rtl; text-align: right; }
          .section-title { color: #314020; font-size: 16px; font-weight: bold; margin-bottom: 12px; border-bottom: 2px solid #314020; padding-bottom: 8px; text-align: right; }
          .info-row { display: block; padding: 8px 0; border-bottom: 1px solid #e8e8e8; text-align: right; direction: rtl; }
          .info-row:last-child { border-bottom: none; }
          .label { color: #666; font-weight: bold; }
          .value { color: #314020; margin-right: 10px; }
          .items-section { margin-top: 20px; text-align: right; direction: rtl; }
          .items-title { color: #314020; font-size: 18px; margin-bottom: 15px; text-align: right; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>הזמנה חדשה - ${safe.customer_name}</h1>
          </div>
          <div class="content">
            <!-- 1. Event Details -->
            <div class="info-box">
              <div class="section-title">פרטי האירוע</div>
              <div class="info-row">
                <span class="label">תאריך האירוע: </span>
                <span class="value">${new Date(safe.event_date).toLocaleDateString('he-IL')}</span>
              </div>
              ${safe.day_of_week ? `
              <div class="info-row">
                <span class="label">יום בשבוע: </span>
                <span class="value">${safe.day_of_week}</span>
              </div>
              ` : ''}
              ${safe.dress_color ? `
              <div class="info-row">
                <span class="label">גוון שמלה: </span>
                <span class="value">${safe.dress_color}</span>
              </div>
              ` : ''}
            </div>

            <!-- 2. Ordered Items -->
            <div class="info-box">
              <div class="section-title">פריטים שהוזמנו</div>
              ${itemsHtml}
            </div>

            <!-- 3. Customer Details -->
            <div class="info-box">
              <div class="section-title">פרטי הלקוח</div>
              <div class="info-row">
                <span class="label">שם המזמין: </span>
                <span class="value">${safe.customer_name}</span>
              </div>
              <div class="info-row">
                <span class="label">טלפון: </span>
                <span class="value"><a href="tel:${safe.phone}" style="color: #314020;">${safe.phone}</a></span>
              </div>
              ${safe.phone_mechutenet ? `
              <div class="info-row">
                <span class="label">טלפון מחותנת: </span>
                <span class="value"><a href="tel:${safe.phone_mechutenet}" style="color: #314020;">${safe.phone_mechutenet}</a></span>
              </div>
              ` : ''}
            </div>

            <!-- 4. Delivery Address -->
            ${safe.address ? `
            <div class="info-box">
              <div class="section-title">כתובת</div>
              <div class="info-row">
                <span class="label">כתובת למשלוח: </span>
                <span class="value">${safe.address}</span>
              </div>
            </div>
            ` : ''}

            <!-- 5. Payment Method -->
            ${safe.payment_method ? `
            <div class="info-box">
              <div class="section-title">אמצעי תשלום</div>
              ${safeItems.some((item: any) => item.price) ? `
              <div class="info-row">
                <span class="label">סכום לתשלום: </span>
                <span class="value">${safeItems.filter((item: any) => item.price).map((item: any) => item.price).join(', ')}</span>
              </div>
              ` : ''}
              <div class="info-row">
                <span class="label">שיטת תשלום: </span>
                <span class="value">${paymentMethodLabels[safe.payment_method] || safe.payment_method}</span>
              </div>
            </div>
            ` : ''}

            <!-- 6. Notes -->
            ${safe.notes ? `
            <div class="info-box">
              <div class="section-title">הערות</div>
              <div style="padding: 10px 0; color: #314020;">
                ${safe.notes}
              </div>
            </div>
            ` : ''}

            <!-- 7. Order Metadata -->
            <div class="info-box">
              <div class="section-title">פרטי הזמנה</div>
              <div class="info-row">
                <span class="label">תאריך הזמנה: </span>
                <span class="value">${new Date(safe.created_at).toLocaleDateString('he-IL')} ${new Date(safe.created_at).toLocaleTimeString('he-IL')}</span>
              </div>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;

    console.log('Sending admin email...');
    const emailResponse = await sendEmail(subject, emailContent);
    console.log('Admin email sent successfully:', emailResponse);

    // Send confirmation email to customer if email provided
    if (customerEmailValid) {
      console.log('Sending customer confirmation email');
      
      // Payment method explanations
      const paymentMethodDetails: Record<string, string> = {
        'cash': 'ניצור איתכם קשר בהמשך לצורך התשלום',
        'bit': 'יש להעביר לטלפון: 052-7669989',
        'credit': 'ניצור איתכם קשר בהמשך לצורך התשלום',
        'transfer': 'בנק מזרחי טפחות, סניף 722, חשבון 102979 ע"ש רובינשטיין רחל'
      };

      const customerEmailContent = `
        <!DOCTYPE html>
        <html dir="rtl" lang="he">
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 20px; direction: rtl; text-align: right; }
            .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { background: #314020; color: white; padding: 30px; text-align: center; }
            .header h1 { margin: 0; font-size: 28px; }
            .header p { margin: 10px 0 0 0; opacity: 0.9; font-size: 16px; }
            .content { padding: 30px; text-align: right; direction: rtl; }
            .thank-you { background: linear-gradient(135deg, #f8fbf4 0%, #e8f5e0 100%); border-radius: 12px; padding: 25px; margin-bottom: 25px; text-align: right; }
            .thank-you h2 { color: #314020; margin: 0 0 10px 0; font-size: 22px; text-align: right; }
            .thank-you p { color: #666; margin: 0; text-align: right; }
            .info-box { background: #fafafa; border-radius: 8px; padding: 20px; margin-bottom: 20px; border: 1px solid #e8e8e8; text-align: right; direction: rtl; }
            .section-title { color: #314020; font-size: 16px; font-weight: bold; margin-bottom: 12px; border-bottom: 2px solid #314020; padding-bottom: 8px; text-align: right; }
            .info-row { display: block; padding: 10px 0; border-bottom: 1px solid #eee; text-align: right; direction: rtl; }
            .info-row:last-child { border-bottom: none; }
            .label { color: #888; font-size: 14px; }
            .value { color: #314020; font-weight: bold; margin-right: 8px; }
            .payment-detail { color: #666; font-size: 13px; margin-top: 5px; display: block; }
            .items-section { margin-bottom: 25px; text-align: right; direction: rtl; }
            .items-title { color: #314020; font-size: 18px; margin-bottom: 15px; border-bottom: 2px solid #314020; padding-bottom: 10px; text-align: right; }
            .item-card { border: 1px solid #e0e0e0; border-radius: 10px; padding: 15px; margin-bottom: 12px; background: #fafafa; text-align: right; direction: rtl; }
            .item-card img { width: 80px; height: 100px; object-fit: cover; border-radius: 8px; }
            .item-card h3 { margin: 0; color: #314020; font-size: 16px; text-align: right; }
            .item-card p { margin: 5px 0 0 0; color: #666; font-size: 14px; text-align: right; }
            .footer { background: #f8fbf4; padding: 25px; text-align: right; border-top: 1px solid #e8e8e8; direction: rtl; }
            .footer p { color: #666; margin: 5px 0; font-size: 14px; text-align: right; }
            .footer a { color: #314020; text-decoration: none; font-weight: bold; }
            .contact-note { background: #fff8e1; border: 1px solid #ffe082; padding: 15px; border-radius: 8px; margin-top: 20px; text-align: right; direction: rtl; }
            .contact-note p { margin: 0; color: #5d4037; font-size: 14px; }
            .contact-note a { color: #314020; font-weight: bold; }
            .no-reply { background: #f5f5f5; padding: 12px; text-align: center; color: #999; font-size: 12px; margin-top: 15px; border-radius: 6px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>בוקט - עיצוב אירועים</h1>
              <p>אישור הזמנה</p>
            </div>
            <div class="content">
              <div class="thank-you">
                <h2>תודה על הזמנתך, ${safe.customer_name}!</h2>
                <p>הזמנתך התקבלה בהצלחה וניצור איתך קשר בהקדם</p>
              </div>
              
              <!-- 1. Ordered Items -->
              <div class="items-section">
                <div class="section-title">הפריטים שהזמנת</div>
                ${safeItems.map((item: any) => `
                  <div class="item-card">
                    <table style="width: 100%; direction: rtl;">
                      <tr>
                        <td style="vertical-align: top; padding-left: 15px; text-align: right;">
                          <h3>דגם ${item.title}</h3>
                          <p>כמות: ${item.quantity}</p>
                        </td>
                        <td style="width: 100px; vertical-align: top;">
                          <img src="${item.image_url}" alt="${item.title}">
                        </td>
                      </tr>
                    </table>
                  </div>
                `).join('')}
              </div>
              
              <!-- 2. Event Date -->
              <div class="info-box">
                <div class="section-title">פרטי האירוע</div>
                <div class="info-row">
                  <span class="label">תאריך האירוע: </span>
                  <span class="value">${new Date(safe.event_date).toLocaleDateString('he-IL')}</span>
                </div>
                ${safe.day_of_week ? `
                <div class="info-row">
                  <span class="label">יום בשבוע: </span>
                  <span class="value">${safe.day_of_week}</span>
                </div>
                ` : ''}
                ${safe.dress_color ? `
                <div class="info-row">
                  <span class="label">גוון שמלה: </span>
                  <span class="value">${safe.dress_color}</span>
                </div>
                ` : ''}
              </div>
              
              <!-- 3. Address -->
              ${safe.address ? `
              <div class="info-box">
                <div class="section-title">כתובת</div>
                <div class="info-row">
                  <span class="value">${safe.address}</span>
                </div>
              </div>
              ` : ''}
              
              <!-- 4. Customer Details -->
              <div class="info-box">
                <div class="section-title">פרטי הלקוח</div>
                <div class="info-row">
                  <span class="label">שם: </span>
                  <span class="value">${safe.customer_name}</span>
                </div>
                <div class="info-row">
                  <span class="label">טלפון: </span>
                  <span class="value">${safe.phone}</span>
                </div>
                ${safe.phone_mechutenet ? `
                <div class="info-row">
                  <span class="label">טלפון מחותנת: </span>
                  <span class="value">${safe.phone_mechutenet}</span>
                </div>
                ` : ''}
              </div>
              
              <!-- 5. Payment Method with Explanation -->
              ${safe.payment_method ? `
              <div class="info-box">
                <div class="section-title">אמצעי תשלום</div>
                ${safeItems.some((item: any) => item.price) ? `
                <div class="info-row">
                  <span class="label">סכום לתשלום: </span>
                  <span class="value">${safeItems.filter((item: any) => item.price).map((item: any) => item.price).join(', ')}</span>
                </div>
                ` : ''}
                <div class="info-row">
                  <span class="label">שיטת תשלום: </span>
                  <span class="value">${paymentMethodLabels[safe.payment_method] || safe.payment_method}</span>
                  <span class="payment-detail">${paymentMethodDetails[safe.payment_method] || ''}</span>
                </div>
              </div>
              ` : ''}
              
              <!-- Contact Note -->
              <div class="contact-note">
                <p>אם אחד מהפרטים אינו נכון, ניתן ליצור איתנו קשר <a href="https://bouquet.lovable.app/contact">באתר</a> או בטלפון/וואטסאפ: <a href="tel:052-7614436">052-7614436</a></p>
              </div>
              
              <!-- No Reply Notice -->
              <div class="no-reply">
                אין להשיב למייל זה
              </div>
            </div>
            <div class="footer">
              <p><strong>בוקט - רוחי רובינשטיין</strong></p>
              <p>עיצוב אירועים | זרי כלה | זרי אירוסין | כסאות כלה</p>
            </div>
          </div>
        </body>
        </html>
      `;
      
      try {
        const customerEmailResponse = await sendEmailToCustomer(customerEmail, 'אישור הזמנה - בוקט עיצוב אירועים', customerEmailContent);
        console.log('Customer confirmation email sent successfully:', customerEmailResponse);
      } catch (customerEmailError) {
        console.error('Failed to send customer email, but admin email was sent:', customerEmailError);
      }
    }

    return new Response(JSON.stringify({ success: true, message: 'Order received and email sent successfully' }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    });
  } catch (error: any) {
    console.error('Error in send-order function:', error);
    return new Response(
      JSON.stringify({ error: 'שגיאה בשליחת ההזמנה' }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
};

serve(handler);
