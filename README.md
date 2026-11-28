# Smart Canteen Pre-Order & Pickup Website

A beginner-friendly **Smart Canteen** web application built using plain **HTML, CSS, JavaScript**, and **Supabase** (PostgreSQL database + Authentication + Realtime).

---

## Project Folder Structure

- `index.html` — Student website (Home, Student Login, Food Menu, Cart, Place Order, Live Token Tracker).
- `admin.html` — Separate Admin Dashboard (Admin Login, Live Realtime Orders Table, Food Availability Manager).
- `css/styles.css` — Cream, green, and orange responsive styling for phones and laptops.
- `js/supabase-config.js` — Connects the frontend to your Supabase project using only the public URL and public publishable key.
- `js/menu-data.js` — Food items across **Snacks**, **Food**, and **Lunch**, synced with Supabase.
- `js/student.js` — Student login validation, menu filtering, cart calculations, order placement, and live token updates.
- `js/admin.js` — Admin login via Supabase Auth, real-time order listener, order status updates, and food availability toggle.
- `images/` — Clean local food illustrations (SVG) so images always load reliably.
- `supabase-setup.sql` — Safe SQL script that configures permissions (RLS) and Realtime without deleting any existing tables.

---

## Step-by-Step Setup Before Testing

1. **Run the SQL setup in Supabase**
   - Open your Supabase Dashboard → **SQL Editor** → **New Query**.
   - Copy and paste the contents of `supabase-setup.sql` and click **Run**.

2. **Create your Admin Login account**
   - In Supabase Dashboard, go to **Authentication → Users → Add user → Create new user**.
   - Enter an email (for example `admin@college.edu`) and password, and turn **Auto Confirm User** ON.
   - Then run this single line in **SQL Editor** (with your real admin email):
     ```sql
     INSERT INTO public.admins (email) VALUES ('admin@college.edu') ON CONFLICT DO NOTHING;
     ```
   - *(Recommended)* In **Authentication → Sign In / Providers**, disable **"Allow new users to sign up"** so only admins you create can sign in.

3. **Run & Share the Website**
   - For local testing, open the folder in VS Code and click **Go Live** (Live Server extension), or run `python -m http.server 8080`.
   - To share one link with all students on their mobile phones, upload this folder to **Netlify Drop**, **Vercel**, or **GitHub Pages** — every phone will connect to the exact same Supabase database!

---

## How to Explain This Project to Your Teachers

1. **Problem Statement**: College students waste break time standing in long canteen queues.
2. **Solution**: Students open one shared website link on their phones, enter their name and register number, pick available food items from **Snacks**, **Food**, or **Lunch**, choose a **12:00–12:50** pickup slot, and get a unique token (e.g., `SC-4821`).
3. **Database & Realtime**: Instead of saving orders locally on one device (`localStorage`), every order is saved to a central **Supabase PostgreSQL** database. The **Admin Dashboard** uses **Supabase Realtime** (WebSockets), so whenever a student places an order from any phone, it appears instantly on the canteen admin's screen without refreshing.
4. **Security**: Only the public publishable key is in frontend code. Admin login uses **Supabase Authentication**, and **Row Level Security (RLS)** ensures students can only place `Pending` orders, while only verified admins in `public.admins` can change order statuses or mark food unavailable.
