import { useEffect, useState } from "react";
import * as Font from "expo-font";
import {
  Manrope_300Light,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import {
  Lato_300Light,
  Lato_400Regular,
  Lato_400Regular_Italic,
  Lato_700Bold,
  Lato_700Bold_Italic,
  Lato_900Black,
} from "@expo-google-fonts/lato";

const FONT_ASSET_MAP = {
  Manrope_300Light,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  Lato_300Light,
  Lato_400Regular,
  Lato_400Regular_Italic,
  Lato_700Bold,
  Lato_700Bold_Italic,
  Lato_900Black,
};

/**
 * Loads bundled offline Manrope + Lato fonts.
 * On any failure, marks ready=true with loaded=false so OS sans-serif renders cleanly
 * (NEVER leaves the screen blank or invisible!).
 */
export function useAppFonts(): { ready: boolean; fontsLoaded: boolean } {
  const [state, setState] = useState({ ready: false, fontsLoaded: false });

  useEffect(() => {
    let active = true;
    Font.loadAsync(FONT_ASSET_MAP)
      .then(() => {
        if (active) setState({ ready: true, fontsLoaded: true });
      })
      .catch(() => {
        if (active) setState({ ready: true, fontsLoaded: false });
      });
    return () => {
      active = false;
    };
  }, []);

  return state;
}
