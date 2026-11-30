import { redirect } from "next/navigation";

/**
 * /dashboard is kept as a stable redirect to /audit so that any
 * existing bookmarks, PRD links, or Razorpay webhook callbacks
 * still land the user in the right place after the route rename.
 */
export default function DashboardRedirectPage() {
  redirect("/audit");
}
