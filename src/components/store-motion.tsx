"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function StoreMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const root = document.querySelector(".storefront");
    if (!root || !window.IntersectionObserver || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new Set<HTMLElement>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.removeAttribute("data-motion-pending");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.06, rootMargin: "0px 0px -24px 0px" });
    const register = () => {
      root.querySelectorAll<HTMLElement>(".section-heading, .product-card, .about, footer").forEach((element, index) => {
        if (seen.has(element)) return;
        seen.add(element);
        if (element.getBoundingClientRect().top < window.innerHeight) return;
        element.classList.add("store-motion-item");
        element.style.setProperty("--motion-delay", element.matches(".product-card") ? `${index % 4 * 50}ms` : "0ms");
        element.setAttribute("data-motion-pending", "true");
        observer.observe(element);
      });
    };
    register();
    let frame = 0;
    const updates = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(register);
    });
    updates.observe(root, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      updates.disconnect();
      observer.disconnect();
      for (const element of seen) {
        element.removeAttribute("data-motion-pending");
        element.classList.remove("store-motion-item");
        element.style.removeProperty("--motion-delay");
      }
    };
  }, [pathname]);
  return null;
}
