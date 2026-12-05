import { useQuery } from "@tanstack/react-query";
import { listWelcomeScreens } from "../api/welcomeScreensApi";

export const WELCOME_SCREENS_KEY = ["welcome-screens"] as const;

export const useWelcomeScreens = () =>
  useQuery({ queryKey: WELCOME_SCREENS_KEY, queryFn: listWelcomeScreens });
