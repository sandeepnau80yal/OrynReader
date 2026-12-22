import { useSyncExternalStore } from "react";
import { usePreference } from "./usePreference";

// Wide tablets can report desktop dimensions and even have a paired mouse.
// iPadOS in desktop mode identifies itself as a touch-capable Mac.
const desktop = window.matchMedia("(min-width: 960px) and (hover: hover) and (pointer: fine)");

function supportsSpreads() {
  const { userAgent, userAgentData, maxTouchPoints } = navigator;
  const mobile = userAgentData?.mobile || /Android|iPad|iPhone|iPod|Mobile|Tablet|Silk\/|Kindle/i.test(userAgent);
  const touchMac = /Macintosh/i.test(userAgent) && maxTouchPoints > 1;
  return desktop.matches && !mobile && !touchMac;
}

function subscribe(listener) {
  desktop.addEventListener("change", listener);
  return () => desktop.removeEventListener("change", listener);
}

export function usePageLayout() {
  const available = useSyncExternalStore(subscribe, supportsSpreads);
  const [preferred, setPreferred] = usePreference("oryn-page-layout", "single",
    value => value === "double" ? "double" : "single");

  return {
    available,
    double: available && preferred === "double",
    toggle: () => setPreferred(value => value === "double" ? "single" : "double"),
  };
}
