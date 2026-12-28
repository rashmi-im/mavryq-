import html
import json
import logging
import smtplib
import ssl
import textwrap
import urllib.error
import urllib.request
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger("app.services.email")
LAST_DISPATCH_LOGS: list[str] = []


def _send_via_resend(
    to_email: str, subject: str, html_content: str, plain_content: str, label: str
) -> bool:
    """
    Sends an email using Resend's REST API over HTTPS (Port 443).
    Guaranteed to bypass cloud hosting SMTP port firewalls.
    """
    if not settings.resend_api_key or not settings.resend_api_key.strip():
        return False

    api_key = settings.resend_api_key.strip().strip('"').strip("'")
    sender_email = settings.emails_from_email or "YOUR_EMAIL"
    sender_name = settings.emails_from_name or "MAVRYQ"
    from_sender = f"{sender_name} <{sender_email}>"

    payload = {
        "from": from_sender,
        "to": [to_email],
        "subject": subject,
        "html": html_content,
        "text": plain_content,
    }

    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "MAVRYQ/1.0",
        },
        method="POST",
    )

    ctx = ssl.create_default_context()

    for current_from in [from_sender]:
        payload["from"] = current_from
        req = urllib.request.Request(
            "https://api.resend.com/emails",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "User-Agent": "MAVRYQ/1.0",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=10, context=ctx) as response:
                if response.status in (200, 201):
                    logger.info("Successfully sent %s to %s via Resend API (From: %s)", label, to_email, current_from)
                    print(f"✅ [RESEND API] {label} successfully delivered to {to_email} via {current_from}")
                    return True
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            logger.error("Resend API HTTP Error %s for %s: %s", exc.code, current_from, err_body)
            print(f"⚠️ [RESEND API ATTEMPT {current_from}] HTTP {exc.code}: {err_body}")
            if exc.code in (400, 403, 422) and current_from != "MAVRYQ <onboarding@resend.dev>":
                continue # Try fallback to onboarding@resend.dev
        except Exception as exc:
            logger.error("Resend API Error: %s", exc)
            print(f"⚠️ [RESEND API ERROR] {exc}")

    return False

def _send_via_brevo(
    to_email: str, subject: str, html_content: str, plain_content: str, label: str
) -> bool:
    """
    Sends an email using Brevo's REST API over HTTPS.
    Allows sending to ANY recipient email address on free tier without domain verification.
    """
    if not settings.brevo_api_key or not settings.brevo_api_key.strip():
        return False

    api_key = settings.brevo_api_key.strip().strip('"').strip("'")
    sender_email = (settings.emails_from_email or settings.smtp_username or "YOUR_EMAIL").strip().lower()
    sender_name = settings.emails_from_name or "MAVRYQ"

    # If key starts with xsmtpsib-, use Brevo SMTP Relay (Port 587 TLS)
    if api_key.startswith("xsmtpsib-"):
        smtp_user = settings.smtp_username.strip() if settings.smtp_username else ""
        if not smtp_user:
            logger.error("Brevo SMTP relay key configured, but SMTP_USERNAME is empty.")
            LAST_DISPATCH_LOGS.append("Brevo SMTP Relay skipped: SMTP_USERNAME is empty")
            return False

        for from_addr in [f"{sender_name} <{sender_email}>", f"{sender_name} <{smtp_user}>"]:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = from_addr
            msg["To"] = to_email
            msg.set_content(plain_content)
            msg.add_alternative(html_content, subtype="html")

            try:
                attempt_msg = f"Brevo SMTP Relay attempting {from_addr} via smtp-relay.brevo.com:587"
                # pyrefly: ignore [unknown-name]
                LAST_DISPATCH_LOGS.append(attempt_msg)
                print(f"📧 [BREVO SMTP RELAY ATTEMPT {from_addr}] Sending '{label}' to {to_email} via smtp-relay.brevo.com:587...")
                with smtplib.SMTP("smtp-relay.brevo.com", 587, timeout=10) as server:
                    server.starttls()
                    server.login(smtp_user, api_key)
                    server.send_message(msg)
                    logger.info("Successfully sent %s to %s via Brevo SMTP Relay (From: %s)", label, to_email, from_addr)
                    # pyrefly: ignore [unknown-name]
                    LAST_DISPATCH_LOGS.append(f"SUCCESS via Brevo SMTP Relay ({from_addr})")
                    print(f"✅ [BREVO SMTP RELAY] {label} successfully delivered to {to_email} via {from_addr}")
                    return True
            except Exception as exc:
                err_text = f"Brevo SMTP Relay Error for {from_addr}: {type(exc).__name__}: {exc}"
                # pyrefly: ignore [unknown-name]
                LAST_DISPATCH_LOGS.append(err_text)
                logger.error("Brevo SMTP Relay Error for %s: %s", from_addr, exc)
                print(f"⚠️ [BREVO SMTP RELAY ERROR {from_addr}] {exc}")
                continue

    payload = {
        "sender": {"name": sender_name, "email": sender_email},
        "to": [{"email": to_email}],
        "subject": subject,
        "htmlContent": html_content,
        "textContent": plain_content,
    }

    req = urllib.request.Request(
        "https://api.brevo.com/v3/smtp/email",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "MAVRYQ/1.0",
        },
        method="POST",
    )

    senders_to_try = [sender_email]

    ctx = ssl.create_default_context()

    for curr_sender in senders_to_try:
        payload["sender"] = {"name": sender_name, "email": curr_sender}
        req = urllib.request.Request(
            "https://api.brevo.com/v3/smtp/email",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "api-key": api_key,
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": "MAVRYQ/1.0",
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=10, context=ctx) as response:
                if response.status in (200, 201, 202):
                    logger.info("Successfully sent %s to %s via Brevo API (Sender: %s)", label, to_email, curr_sender)
                    print(f"✅ [BREVO API] {label} successfully delivered to {to_email} via sender {curr_sender}")
                    return True
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode("utf-8", errors="ignore")
            logger.error("Brevo API HTTP Error %s for %s: %s", exc.code, curr_sender, err_body)
            print(f"⚠️ [BREVO API ERROR {curr_sender}] HTTP {exc.code}: {err_body}")
            if exc.code in (400, 401, 403, 422):
                continue

    return False


def _dispatch_email(
    to_email: str,
    subject: str,
    html_content: str,
    plain_content: str,
    label: str = "Email",
) -> bool:
    """
    Dispatch email using:
    1. Brevo API
    2. Resend API
    3. Direct SMTP

    Detailed logs are included for Render production debugging.
    """

    global LAST_DISPATCH_LOGS
    LAST_DISPATCH_LOGS = []

    print("=" * 80)
    print(f"📨 EMAIL DISPATCH STARTED")
    print(f"📌 Label      : {label}")
    print(f"📌 Recipient  : {to_email}")
    print(f"📌 Subject    : {subject}")
    print("=" * 80)

    # ------------------------------------------------------------------
    # 1. BREVO
    # ------------------------------------------------------------------
    if settings.brevo_api_key and settings.brevo_api_key.strip():
        print("🔵 BREVO API KEY FOUND")
        print(f"📤 Attempting Brevo API → {to_email}")

        try:
            result = _send_via_brevo(
                to_email,
                subject,
                html_content,
                plain_content,
                label,
            )

            print(f"🔵 BREVO RESULT: {result}")

            if result:
                print("✅ EMAIL SENT SUCCESSFULLY VIA BREVO")
                print("=" * 80)
                return True

            print("⚠️ BREVO FAILED — moving to Resend/SMTP")

        except Exception as exc:
            print(
                f"❌ BREVO UNEXPECTED ERROR: "
                f"{type(exc).__name__}: {exc}"
            )

    else:
        print("ℹ️ BREVO API KEY NOT CONFIGURED")

    # ------------------------------------------------------------------
    # 2. RESEND
    # ------------------------------------------------------------------
    if settings.resend_api_key and settings.resend_api_key.strip():
        print("🟣 RESEND API KEY FOUND")
        print(f"📤 Attempting Resend API → {to_email}")

        try:
            result = _send_via_resend(
                to_email,
                subject,
                html_content,
                plain_content,
                label,
            )

            print(f"🟣 RESEND RESULT: {result}")

            if result:
                print("✅ EMAIL SENT SUCCESSFULLY VIA RESEND")
                print("=" * 80)
                return True

            print("⚠️ RESEND FAILED — moving to SMTP")

        except Exception as exc:
            print(
                f"❌ RESEND UNEXPECTED ERROR: "
                f"{type(exc).__name__}: {exc}"
            )

    else:
        print("ℹ️ RESEND API KEY NOT CONFIGURED")

    # ------------------------------------------------------------------
    # 3. SMTP
    # ------------------------------------------------------------------
    print("🟢 CHECKING SMTP CONFIGURATION")

    if not settings.smtp_host:
        print("❌ SMTP_HOST IS EMPTY")

    if not settings.smtp_username:
        print("❌ SMTP_USERNAME IS EMPTY")

    if not settings.smtp_password:
        print("❌ SMTP_PASSWORD IS EMPTY")

    if settings.smtp_host and settings.smtp_username:

        sender_email = (
            settings.emails_from_email
            or settings.smtp_username
        ).strip().lower()

        sender_name = (
            settings.emails_from_name
            or "MAVRYQ"
        )

        print(f"📌 SMTP Host     : {settings.smtp_host}")
        print(f"📌 SMTP Port     : {settings.smtp_port}")
        print(f"📌 SMTP Username : {settings.smtp_username}")
        print(f"📌 SMTP TLS      : {settings.smtp_tls}")
        print(f"📌 Sender        : {sender_email}")
        print(f"📌 Recipient     : {to_email}")

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"{sender_name} <{sender_email}>"
        msg["To"] = to_email

        msg.set_content(plain_content)
        msg.add_alternative(html_content, subtype="html")

        clean_username = settings.smtp_username.strip()
        clean_password = (
            settings.smtp_password.replace(" ", "").strip()
            if settings.smtp_password
            else ""
        )

        ports_to_try = (
            [587, 465]
            if settings.smtp_port == 587
            else [settings.smtp_port, 465, 587]
        )

        for port in ports_to_try:

            print("-" * 60)
            print(f"📧 SMTP ATTEMPT")
            print(f"Host       : {settings.smtp_host}")
            print(f"Port       : {port}")
            print(f"Username   : {clean_username}")
            print(f"Recipient  : {to_email}")

            try:

                if port == 465:

                    print("🔐 Using SMTP SSL")

                    with smtplib.SMTP_SSL(
                        settings.smtp_host,
                        port,
                        timeout=15,
                    ) as server:

                        print("✅ SMTP SSL CONNECTION SUCCESS")

                        if clean_password:
                            print("🔑 Attempting SMTP LOGIN")

                            server.login(
                                clean_username,
                                clean_password,
                            )

                            print("✅ SMTP LOGIN SUCCESS")

                        print("📤 Sending email...")

                        server.send_message(msg)

                else:

                    print("🔐 Using SMTP STARTTLS")

                    with smtplib.SMTP(
                        settings.smtp_host,
                        port,
                        timeout=15,
                    ) as server:

                        print("✅ SMTP CONNECTION SUCCESS")

                        if settings.smtp_tls:
                            print("🔐 Starting TLS")

                            server.starttls()

                            print("✅ TLS STARTED")

                        if clean_password:
                            print("🔑 Attempting SMTP LOGIN")

                            server.login(
                                clean_username,
                                clean_password,
                            )

                            print("✅ SMTP LOGIN SUCCESS")

                        print("📤 Sending email...")

                        server.send_message(msg)

                print(
                    f"✅ EMAIL SENT SUCCESSFULLY "
                    f"TO {to_email} VIA {settings.smtp_host}:{port}"
                )

                LAST_DISPATCH_LOGS.append(
                    f"SUCCESS via {settings.smtp_host}:{port}"
                )

                print("=" * 80)

                return True

            except Exception as exc:

                print("=" * 60)
                print("❌ SMTP EMAIL FAILED")
                print(f"Exception Type : {type(exc).__name__}")
                print(f"Error Message  : {str(exc)}")
                print(
                    f"SMTP Server    : "
                    f"{settings.smtp_host}:{port}"
                )
                print(f"Recipient      : {to_email}")
                print("=" * 60)

                LAST_DISPATCH_LOGS.append(
                    f"Port {port} Error: "
                    f"{type(exc).__name__}: {exc}"
                )

                logger.exception(
                    "SMTP failure while sending %s to %s",
                    label,
                    to_email,
                )

                continue

    else:

        print("❌ SMTP CONFIGURATION INVALID")
        print(f"SMTP_HOST     = {bool(settings.smtp_host)}")
        print(f"SMTP_USERNAME = {bool(settings.smtp_username)}")
        print(f"SMTP_PASSWORD = {bool(settings.smtp_password)}")

    LAST_DISPATCH_LOGS.append(
        "All email dispatch attempts failed"
    )

    print("❌ ALL EMAIL PROVIDERS FAILED")
    print(f"❌ Could NOT send email to: {to_email}")
    print("=" * 80)

    return False


def send_otp_email(to_email: str, otp_code: str) -> bool:
    """
    Sends a 6-digit OTP verification email to the user using configured Resend API or SMTP settings.
    """
    subject = f"Your Verification Code: {otp_code} - MAVRYQ"

    plain_content = textwrap.dedent(f"""\
        Hello,

        Your verification code for MAVRYQ registration is:

        {otp_code}

        This code will expire in 10 minutes. If you did not request this, you can safely ignore this email.

        Best regards,
        MAVRYQ Team
    """)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 500px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.04); }}
        .logo {{ font-size: 20px; font-weight: 700; color: #0b112c; letter-spacing: 0.05em; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }}
        .logo span {{ color: #b45309; }}
        .title {{ font-size: 18px; font-weight: 600; margin-bottom: 12px; color: #0f172a; }}
        .text {{ font-size: 14px; line-height: 1.5; color: #475569; margin-bottom: 24px; }}
        .otp-box {{ background: #f1f5f9; border: 1px dashed #cbd5e1; border-radius: 6px; padding: 16px; text-align: center; margin-bottom: 24px; }}
        .otp-code {{ font-family: monospace; font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #0b112c; }}
        .footer {{ font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">MAV<span>RYQ</span></div>
        <div class="title">Verify Your Email Address</div>
        <p class="text">Thank you for registering. Use the 6-digit verification code below to complete your account setup:</p>
        <div class="otp-box">
          <div class="otp-code">{otp_code}</div>
        </div>
        <p class="text" style="font-size: 12px;">This code is valid for <strong>10 minutes</strong>. If you did not request this code, please ignore this email.</p>
        <div class="footer">
          &copy; MAVRYQ. All rights reserved.
        </div>
      </div>
    </body>
    </html>
    """

    return _dispatch_email(to_email, subject, html_content, plain_content, label=f"OTP {otp_code}")


def send_deadline_reminder_email(
    to_email: str,
    recipient_name: str,
    task_title: str,
    due_date_str: str,
    priority: str,
    is_overdue: bool,
    is_manager: bool,
    other_party_name: str,
) -> bool:
    """
    Sends a task deadline reminder email to either the employee or the manager.
    """
    if not settings.smtp_host or not settings.smtp_username:
        logger.info(
            "SMTP not configured. Skipping deadline email to %s for task: %s",
            to_email,
            task_title,
        )
        return False

    sender_email = settings.emails_from_email or settings.smtp_username
    sender_name = settings.emails_from_name or "MAVRYQ"
    from_header = f"{sender_name} <{sender_email}>"

    urgency_tag = "🚨 OVERDUE" if is_overdue else "⚠️ DEADLINE REMINDER"
    subject = f"{urgency_tag}: '{task_title}' (Due: {due_date_str}) - MAVRYQ"

    status_color = "#dc2626" if is_overdue else "#d97706"
    status_bg = "#fef2f2" if is_overdue else "#fffbeb"
    status_border = "#f87171" if is_overdue else "#fcd34d"
    headline = "Task is Overdue!" if is_overdue else "Task Deadline Approaching"

    safe_recipient = html.escape(recipient_name)
    safe_other = html.escape(other_party_name)
    safe_title = html.escape(task_title)
    safe_due = html.escape(due_date_str)
    safe_priority = html.escape(priority.upper())
    safe_url = html.escape(f"{settings.frontend_url.rstrip('/')}/tasks", quote=True)

    target_role_text = (
        f"This is an alert regarding <strong>{safe_other}</strong>'s assigned task."
        if is_manager
        else f"Your manager <strong>{safe_other}</strong> has flagged this task deadline."
    )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = from_header
    msg["To"] = to_email

    plain_content = textwrap.dedent(f"""\
        Hello {recipient_name},

        {urgency_tag}: {task_title}
        Due Date: {due_date_str}
        Priority: {priority.upper()}

        {target_role_text}

        Please log in to your MAVRYQ dashboard to review or submit task progress:
        {settings.frontend_url}/tasks

        Best regards,
        MAVRYQ Team
    """)
    msg.set_content(plain_content)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.04); }}
        .logo {{ font-size: 20px; font-weight: 700; color: #0b112c; letter-spacing: 0.05em; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }}
        .logo span {{ color: #b45309; }}
        .banner {{ background: {status_bg}; border: 1px solid {status_border}; border-radius: 6px; padding: 14px 18px; color: {status_color}; font-weight: 700; font-size: 15px; margin-bottom: 20px; }}
        .title {{ font-size: 17px; font-weight: 700; color: #0f172a; margin-bottom: 8px; }}
        .text {{ font-size: 14px; line-height: 1.5; color: #475569; margin-bottom: 20px; }}
        .details-box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 16px; margin-bottom: 24px; }}
        .detail-row {{ display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 8px; }}
        .detail-row:last-child {{ margin-bottom: 0; }}
        .detail-label {{ color: #64748b; font-weight: 500; }}
        .detail-val {{ color: #0f172a; font-weight: 600; }}
        .btn {{ display: inline-block; background: #0b112c; color: #ffffff !important; font-size: 14px; font-weight: 600; text-decoration: none; padding: 10px 22px; border-radius: 6px; }}
        .footer {{ font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">MAV<span>RYQ</span></div>
        <div class="banner">{headline}</div>
        <div class="title">{safe_title}</div>
        <p class="text">Hello {safe_recipient},<br>{target_role_text}</p>
        <div class="details-box">
          <div class="detail-row">
            <span class="detail-label">Due Date:</span>
            <span class="detail-val">{safe_due}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Priority:</span>
            <span class="detail-val">{safe_priority}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Status:</span>
            <span class="detail-val" style="color: {status_color};">{'OVERDUE' if is_overdue else 'PENDING'}</span>
          </div>
        </div>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="{safe_url}" class="btn">Open MAVRYQ</a>
        </div>
        <div class="footer">
          &copy; MAVRYQ Task Management.
        </div>
      </div>
    </body>
    </html>
    """
    msg.add_alternative(html_content, subtype="html")

    return _dispatch_email(
        to_email,
        subject,
        html_content,
        plain_content,
        label=f"Deadline Reminder for '{task_title}'",
    )


def send_task_assigned_email(
    to_email: str,
    recipient_name: str,
    task_title: str,
    task_description: str | None,
    due_date_str: str,
    priority: str,
    manager_name: str,
    task_link: str | None = None,
) -> bool:
    """
    Sends an email notification when a new task is assigned to an employee,
    including a direct link to open and work on the task in the workspace.
    """
    task_link = task_link or f"{settings.frontend_url.rstrip('/')}/tasks"
    sender_email = settings.emails_from_email or settings.smtp_username or "YOUR_EMAIL"
    sender_name = settings.emails_from_name or "MAVRYQ"

    subject = f"🎯 New Task Assigned: '{task_title}' (Due: {due_date_str}) - MAVRYQ"
    desc_display = task_description if task_description else "No description provided."

    plain_content = f"""Hello {recipient_name},

        You have been assigned a new task by {manager_name}:

        Task: {task_title}
        Priority: {priority.upper()}
        Due Date: {due_date_str}

        Description:
        {desc_display}

        Open your task directly in MAVRYQ:
        {task_link}

        Best regards,
        MAVRYQ Team
    """

    safe_title = html.escape(task_title)
    safe_recipient = html.escape(recipient_name)
    safe_manager = html.escape(manager_name)
    safe_due = html.escape(due_date_str)
    safe_priority = html.escape(priority)
    safe_desc = html.escape(desc_display).replace("\n", "<br>")
    safe_link = html.escape(task_link, quote=True)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.04); }}
        .logo {{ font-size: 20px; font-weight: 700; color: #0b112c; letter-spacing: 0.05em; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }}
        .logo span {{ color: #b45309; }}
        .banner {{ background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 14px 18px; color: #1e40af; font-weight: 700; font-size: 15px; margin-bottom: 20px; }}
        .title {{ font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 10px; }}
        .text {{ font-size: 14px; line-height: 1.5; color: #475569; margin-bottom: 20px; }}
        .details-box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 18px; margin-bottom: 24px; }}
        .detail-row {{ display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 10px; }}
        .detail-row:last-child {{ margin-bottom: 0; }}
        .detail-label {{ color: #64748b; font-weight: 500; }}
        .detail-val {{ color: #0f172a; font-weight: 600; }}
        .desc-box {{ margin-top: 12px; padding-top: 12px; border-top: 1px dashed #e2e8f0; font-size: 13px; color: #334155; line-height: 1.5; }}
        .btn {{ display: inline-block; background: #0b112c; color: #ffffff !important; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 26px; border-radius: 6px; box-shadow: 0 2px 4px rgba(11, 17, 44, 0.2); }}
        .footer {{ font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">MAV<span>RYQ</span></div>
        <div class="banner">🎯 New Task Assigned</div>
        <div class="title">{safe_title}</div>
        <p class="text">Hello <strong>{safe_recipient}</strong>,<br>Your manager <strong>{safe_manager}</strong> has assigned you a new task.</p>
        <div class="details-box">
          <div class="detail-row">
            <span class="detail-label">Assigned By:</span>
            <span class="detail-val">{safe_manager}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Due Date:</span>
            <span class="detail-val">{safe_due}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Priority:</span>
            <span class="detail-val" style="color: #b45309; text-transform: uppercase;">{safe_priority}</span>
          </div>
          <div class="desc-box">
            <strong>Description:</strong><br>
            {safe_desc}
          </div>
        </div>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="{safe_link}" class="btn">👉 View &amp; Work on Task</a>
        </div>
        <div class="footer">
          &copy; MAVRYQ. Task Management Platform.
        </div>
      </div>
    </body>
    </html>
    """

    return _dispatch_email(
        to_email,
        subject,
        html_content,
        plain_content,
        label=f"Task Assignment for '{task_title}'",
    )


def send_task_assigned_confirmation_email(
    to_email: str,
    manager_name: str,
    assignee_name: str,
    assignee_email: str,
    task_title: str,
    task_description: str | None,
    due_date_str: str,
    priority: str,
    task_link: str | None = None,
) -> bool:
    """
    Sends a confirmation email to the manager who assigned a new task,
    including assignee details and the due date.
    """
    task_link = task_link or f"{settings.frontend_url.rstrip('/')}/manager/tasks"
    subject = f"📤 Task Assigned: '{task_title}' to {assignee_name} (Due: {due_date_str}) - MAVRYQ"
    desc_display = task_description if task_description else "No description provided."

    plain_content = f"""Hello {manager_name},

You assigned a new task to {assignee_name} ({assignee_email}):

Task: {task_title}
Assigned To: {assignee_name} ({assignee_email})
Priority: {priority.upper()}
Due Date: {due_date_str}

Description:
{desc_display}

Track this task in MAVRYQ:
{task_link}

Best regards,
MAVRYQ Team
"""

    safe_title = html.escape(task_title)
    safe_manager = html.escape(manager_name)
    safe_assignee = html.escape(assignee_name)
    safe_assignee_email = html.escape(assignee_email)
    safe_due = html.escape(due_date_str)
    safe_priority = html.escape(priority)
    safe_desc = html.escape(desc_display).replace("\n", "<br>")
    safe_link = html.escape(task_link, quote=True)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.04); }}
        .logo {{ font-size: 20px; font-weight: 700; color: #0b112c; letter-spacing: 0.05em; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }}
        .logo span {{ color: #b45309; }}
        .banner {{ background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; padding: 14px 18px; color: #1e40af; font-weight: 700; font-size: 15px; margin-bottom: 20px; }}
        .title {{ font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 10px; }}
        .text {{ font-size: 14px; line-height: 1.5; color: #475569; margin-bottom: 20px; }}
        .details-box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 18px; margin-bottom: 24px; }}
        .detail-row {{ display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 10px; }}
        .detail-row:last-child {{ margin-bottom: 0; }}
        .detail-label {{ color: #64748b; font-weight: 500; }}
        .detail-val {{ color: #0f172a; font-weight: 600; }}
        .desc-box {{ margin-top: 12px; padding-top: 12px; border-top: 1px dashed #e2e8f0; font-size: 13px; color: #334155; line-height: 1.5; }}
        .btn {{ display: inline-block; background: #0b112c; color: #ffffff !important; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 26px; border-radius: 6px; box-shadow: 0 2px 4px rgba(11, 17, 44, 0.2); }}
        .footer {{ font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">MAV<span>RYQ</span></div>
        <div class="banner">📤 Task Assignment Confirmation</div>
        <div class="title">{safe_title}</div>
        <p class="text">Hello <strong>{safe_manager}</strong>,<br>You have assigned this task to <strong>{safe_assignee}</strong> ({safe_assignee_email}).</p>
        <div class="details-box">
          <div class="detail-row">
            <span class="detail-label">Assigned To:</span>
            <span class="detail-val">{safe_assignee}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Due Date:</span>
            <span class="detail-val">{safe_due}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Priority:</span>
            <span class="detail-val" style="color: #b45309; text-transform: uppercase;">{safe_priority}</span>
          </div>
          <div class="desc-box">
            <strong>Description:</strong><br>
            {safe_desc}
          </div>
        </div>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="{safe_link}" class="btn">👉 Track Task</a>
        </div>
        <div class="footer">
          &copy; MAVRYQ. Task Management Platform.
        </div>
      </div>
    </body>
    </html>
    """

    return _dispatch_email(
        to_email,
        subject,
        html_content,
        plain_content,
        label=f"Task Assignment Confirmation for '{task_title}'",
    )


def send_password_reset_email(to_email: str, recipient_name: str, otp_code: str) -> bool:
    """
    Sends a 6-digit password reset verification code to the user's email.
    """
    subject = f"🔐 Password Reset Code: {otp_code} - MAVRYQ"

    plain_content = textwrap.dedent(f"""\
        Hello {recipient_name},

        We received a request to reset your password for MAVRYQ.
        Your 6-digit verification code is:

        {otp_code}

        This code will expire in 10 minutes. If you did not request a password reset, please ignore this email.

        Best regards,
        MAVRYQ Team
    """)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 500px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.04); }}
        .logo {{ font-size: 20px; font-weight: 700; color: #0b112c; letter-spacing: 0.05em; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }}
        .logo span {{ color: #b45309; }}
        .title {{ font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 8px; }}
        .text {{ font-size: 14px; line-height: 1.5; color: #475569; margin-bottom: 20px; }}
        .otp-box {{ background: #eff6ff; border: 1.5px dashed #3b82f6; border-radius: 6px; padding: 18px; text-align: center; margin-bottom: 20px; }}
        .otp-code {{ font-family: monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #1e3a8a; }}
        .footer {{ font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">MAV<span>RYQ</span></div>
        <div class="title">🔐 Reset Your Password</div>
        <p class="text">Hello <strong>{html.escape(recipient_name)}</strong>,<br>We received a request to reset your password. Use the verification code below:</p>
        <div class="otp-box">
          <div class="otp-code">{otp_code}</div>
        </div>
        <p class="text" style="font-size: 12px;">This code will expire in <strong>10 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
        <div class="footer">
          &copy; MAVRYQ Security.
        </div>
      </div>
    </body>
    </html>
    """
    return _dispatch_email(
        to_email,
        subject,
        html_content,
        plain_content,
        label=f"Password Reset OTP {otp_code}",
    )


def send_daily_update_submitted_email(
    to_email: str,
    manager_name: str,
    employee_name: str,
    log_date_str: str,
    work_description: str,
    task_title: str | None = None,
    has_attachment: bool = False,
    update_link: str | None = None,
) -> bool:
    """
    Sends an email to a manager notifying them that an employee submitted a daily work log.
    """
    update_link = update_link or f"{settings.frontend_url.rstrip('/')}/manager/daily-updates"
    subject = f"📝 Daily Work Log Submitted: {employee_name} ({log_date_str}) - MAVRYQ"
    task_info = f"Linked Task: {task_title}\n" if task_title else ""
    attach_info = "Attachment/Proof link attached." if has_attachment else "No attachment."

    plain_content = f"""Hello {manager_name},

{employee_name} has submitted a new daily work log for {log_date_str}.

{task_info}Work Description:
{work_description}

{attach_info}

Review & Approve this submission in MAVRYQ:
{update_link}

Best regards,
MAVRYQ Team
"""

    safe_employee = html.escape(employee_name)
    safe_manager = html.escape(manager_name)
    safe_date = html.escape(log_date_str)
    safe_desc = html.escape(work_description).replace("\n", "<br>")
    safe_task_row = (
        "<div class='detail-row'><span class='detail-label'>Task:</span><span class='detail-val'>"
        + html.escape(task_title)
        + "</span></div>"
        if task_title
        else ""
    )
    safe_link = html.escape(update_link, quote=True)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.04); }}
        .logo {{ font-size: 20px; font-weight: 700; color: #0b112c; letter-spacing: 0.05em; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }}
        .logo span {{ color: #b45309; }}
        .banner {{ background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 14px 18px; color: #166534; font-weight: 700; font-size: 15px; margin-bottom: 20px; }}
        .title {{ font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 10px; }}
        .text {{ font-size: 14px; line-height: 1.5; color: #475569; margin-bottom: 20px; }}
        .details-box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 18px; margin-bottom: 24px; }}
        .detail-row {{ display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 10px; }}
        .detail-row:last-child {{ margin-bottom: 0; }}
        .detail-label {{ color: #64748b; font-weight: 500; }}
        .detail-val {{ color: #0f172a; font-weight: 600; }}
        .desc-box {{ margin-top: 12px; padding-top: 12px; border-top: 1px dashed #e2e8f0; font-size: 13px; color: #334155; line-height: 1.5; }}
        .btn {{ display: inline-block; background: #0b112c; color: #ffffff !important; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 26px; border-radius: 6px; box-shadow: 0 2px 4px rgba(11, 17, 44, 0.2); }}
        .footer {{ font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">MAV<span>RYQ</span></div>
        <div class="banner">📝 New Daily Work Log Submitted</div>
        <div class="title">{safe_employee} logged work for {safe_date}</div>
        <p class="text">Hello <strong>{safe_manager}</strong>,<br>A new daily work log has been submitted for your review.</p>
        <div class="details-box">
          <div class="detail-row">
            <span class="detail-label">Employee:</span>
            <span class="detail-val">{safe_employee}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Log Date:</span>
            <span class="detail-val">{safe_date}</span>
          </div>
          {safe_task_row}
          <div class="desc-box">
            <strong>Work Description:</strong><br>
            {safe_desc}
          </div>
        </div>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="{safe_link}" class="btn">👉 Review &amp; Approve Log</a>
        </div>
        <div class="footer">
          &copy; MAVRYQ Management.
        </div>
      </div>
    </body>
    </html>
    """

    return _dispatch_email(
        to_email,
        subject,
        html_content,
        plain_content,
        label=f"Daily Log from {employee_name}",
    )


def send_task_completed_email(
    to_email: str,
    manager_name: str,
    employee_name: str,
    task_title: str,
    submission_notes: str | None = None,
    has_attachment: bool = False,
    due_date_str: str = "No Due Date",
    task_link: str | None = None,
) -> bool:
    """
    Sends an email to a manager notifying them that an assigned task has been marked completed by an employee.
    """
    task_link = task_link or f"{settings.frontend_url.rstrip('/')}/manager/tasks"
    subject = f"✅ Task Marked Completed: '{task_title}' by {employee_name} (Due: {due_date_str}) - MAVRYQ"
    notes_display = submission_notes if submission_notes else "No notes provided."

    plain_content = f"""Hello {manager_name},

{employee_name} has completed and submitted the task: '{task_title}'.

Due Date: {due_date_str}

Completion Notes:
{notes_display}

View Task Details in MAVRYQ:
{task_link}

Best regards,
MAVRYQ Team
"""

    safe_title = html.escape(task_title)
    safe_manager = html.escape(manager_name)
    safe_employee = html.escape(employee_name)
    safe_due = html.escape(due_date_str)
    safe_notes = html.escape(notes_display).replace("\n", "<br>")
    safe_link = html.escape(task_link, quote=True)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.04); }}
        .logo {{ font-size: 20px; font-weight: 700; color: #0b112c; letter-spacing: 0.05em; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }}
        .logo span {{ color: #b45309; }}
        .banner {{ background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 14px 18px; color: #166534; font-weight: 700; font-size: 15px; margin-bottom: 20px; }}
        .title {{ font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 10px; }}
        .text {{ font-size: 14px; line-height: 1.5; color: #475569; margin-bottom: 20px; }}
        .details-box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 18px; margin-bottom: 24px; }}
        .detail-row {{ display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 10px; }}
        .detail-row:last-child {{ margin-bottom: 0; }}
        .detail-label {{ color: #64748b; font-weight: 500; }}
        .detail-val {{ color: #0f172a; font-weight: 600; }}
        .desc-box {{ margin-top: 12px; padding-top: 12px; border-top: 1px dashed #e2e8f0; font-size: 13px; color: #334155; line-height: 1.5; }}
        .btn {{ display: inline-block; background: #0b112c; color: #ffffff !important; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 26px; border-radius: 6px; box-shadow: 0 2px 4px rgba(11, 17, 44, 0.2); }}
        .footer {{ font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">MAV<span>RYQ</span></div>
        <div class="banner">✅ Task Marked Completed</div>
        <div class="title">{safe_title}</div>
        <p class="text">Hello <strong>{safe_manager}</strong>,<br><strong>{safe_employee}</strong> has completed the assigned task.</p>
        <div class="details-box">
          <div class="detail-row">
            <span class="detail-label">Completed By:</span>
            <span class="detail-val">{safe_employee}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Task:</span>
            <span class="detail-val">{safe_title}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Due Date:</span>
            <span class="detail-val">{safe_due}</span>
          </div>
          <div class="desc-box">
            <strong>Completion Notes / Submission:</strong><br>
            {safe_notes}
          </div>
        </div>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="{safe_link}" class="btn">👉 View Task Details</a>
        </div>
        <div class="footer">
          &copy; MAVRYQ Task Management.
        </div>
      </div>
    </body>
    </html>
    """

    return _dispatch_email(
        to_email,
        subject,
        html_content,
        plain_content,
        label=f"Task Completed '{task_title}'",
    )


def send_daily_update_reviewed_email(
    to_email: str,
    recipient_name: str,
    log_date_str: str,
    status: str,
    manager_name: str,
    manager_feedback: str | None = None,
    log_link: str | None = None,
) -> bool:
    """
    Sends an email notification to an employee when their daily work log is approved or rejected by a manager.
    """
    log_link = log_link or f"{settings.frontend_url.rstrip('/')}/daily-updates"
    is_approved = status.lower() == "approved"
    status_label = "APPROVED 🎉" if is_approved else "NEEDS REVISION ⚠️"
    banner_bg = "#f0fdf4" if is_approved else "#fef2f2"
    banner_border = "#bbf7d0" if is_approved else "#fecaca"
    banner_text = "#166534" if is_approved else "#991b1b"

    subject = f"{'✅' if is_approved else '⚠️'} Daily Work Log {status_label}: {log_date_str} - MAVRYQ"
    feedback_text = manager_feedback if manager_feedback else "No additional remarks."

    plain_content = f"""Hello {recipient_name},

Your daily work log for {log_date_str} has been reviewed by {manager_name}:

Status: {status.upper()}
Manager Feedback: {feedback_text}

View details in MAVRYQ:
{log_link}

Best regards,
MAVRYQ Team
"""

    safe_date = html.escape(log_date_str)
    safe_recipient = html.escape(recipient_name)
    safe_manager = html.escape(manager_name)
    safe_status = html.escape(status)
    safe_feedback = html.escape(feedback_text).replace("\n", "<br>")
    safe_link = html.escape(log_link, quote=True)

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }}
        .container {{ max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.04); }}
        .logo {{ font-size: 20px; font-weight: 700; color: #0b112c; letter-spacing: 0.05em; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }}
        .logo span {{ color: #b45309; }}
        .banner {{ background: {banner_bg}; border: 1px solid {banner_border}; border-radius: 6px; padding: 14px 18px; color: {banner_text}; font-weight: 700; font-size: 15px; margin-bottom: 20px; }}
        .title {{ font-size: 18px; font-weight: 700; color: #0f172a; margin-bottom: 10px; }}
        .text {{ font-size: 14px; line-height: 1.5; color: #475569; margin-bottom: 20px; }}
        .details-box {{ background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 18px; margin-bottom: 24px; }}
        .detail-row {{ display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 10px; }}
        .detail-row:last-child {{ margin-bottom: 0; }}
        .detail-label {{ color: #64748b; font-weight: 500; }}
        .detail-val {{ color: #0f172a; font-weight: 600; }}
        .desc-box {{ margin-top: 12px; padding-top: 12px; border-top: 1px dashed #e2e8f0; font-size: 13px; color: #334155; line-height: 1.5; }}
        .btn {{ display: inline-block; background: #0b112c; color: #ffffff !important; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 26px; border-radius: 6px; box-shadow: 0 2px 4px rgba(11, 17, 44, 0.2); }}
        .footer {{ font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 16px; margin-top: 24px; }}
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">MAV<span>RYQ</span></div>
        <div class="banner">{'✅ Work Log Approved' if is_approved else '⚠️ Revision Requested'}</div>
        <div class="title">Daily Work Log ({safe_date})</div>
        <p class="text">Hello <strong>{safe_recipient}</strong>,<br>Your manager <strong>{safe_manager}</strong> has reviewed your work log for <strong>{safe_date}</strong>.</p>
        <div class="details-box">
          <div class="detail-row">
            <span class="detail-label">Status:</span>
            <span class="detail-val" style="color: {'#166534' if is_approved else '#991b1b'}; text-transform: uppercase;">{safe_status}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Reviewed By:</span>
            <span class="detail-val">{safe_manager}</span>
          </div>
          <div class="desc-box">
            <strong>Manager Feedback:</strong><br>
            {safe_feedback}
          </div>
        </div>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="{safe_link}" class="btn">👉 View Work Log</a>
        </div>
        <div class="footer">
          &copy; MAVRYQ.
        </div>
      </div>
    </body>
    </html>
    """

    return _dispatch_email(
        to_email,
        subject,
        html_content,
        plain_content,
        label=f"Daily Log Review for {recipient_name}",
    )






