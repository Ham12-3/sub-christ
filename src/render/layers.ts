// Which passes draw what. Layer 0 is drawn everywhere. The other two save work where nobody would see the difference.
/** Drawn in the picture and its shading pass, but not in the river's mirror image. */
export const NO_MIRROR = 1;
/** Drawn only in the picture itself: small, thin or indoor things. */
export const MAIN_ONLY = 2;
