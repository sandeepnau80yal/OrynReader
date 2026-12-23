import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function useFeatureMotion(section) {
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.from("li > svg", {
        scale: 0.8, opacity: 0.4, stagger: 0.06, duration: 0.45,
        scrollTrigger: { trigger: section.current, start: "top 85%", once: true },
      });
    });
    return () => media.revert();
  }, { scope: section });
}
