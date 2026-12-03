import { siteConfig } from "@/lib/config";
import { CalendarDays } from "lucide-react";
export default function FloatingDemoBooking() {
  return <a className="floating-demo-booking" href={siteConfig.demoBookingUrl} target="_blank" rel="noopener noreferrer" data-track="demo_booking_click" data-location="floating" aria-label="Book a free demo"><span>Book a free demo</span><CalendarDays size={27} /></a>;
}
