// Tenant branding is stored in the `tenants.branding_config` JSONB column
// and applied at runtime to CSS variables. This is how we support multiple
// parties/clients from a single codebase.

export function applyBranding(brandingConfig) {
  if (!brandingConfig) return;
  const root = document.documentElement;

  if (brandingConfig.primaryColor) {
    root.style.setProperty('--accent', brandingConfig.primaryColor);
  }
  if (brandingConfig.accentSoft) {
    root.style.setProperty('--accent-soft', brandingConfig.accentSoft);
  }

  if (brandingConfig.displayName) {
    document.title = `${brandingConfig.displayName} · Pravas`;
  }
}
