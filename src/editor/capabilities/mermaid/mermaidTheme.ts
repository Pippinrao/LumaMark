export const MERMAID_THEME_VERSION = 'lumamark-mermaid-theme-v1';

export type MermaidThemeName = 'dark' | 'default';

export function mermaidThemeVariables(
  theme: MermaidThemeName,
): Record<string, string> {
  if (theme === 'dark') {
    return {
      background: '#1b1f24',
      clusterBkg: '#232830',
      clusterBorder: '#3a4250',
      edgeLabelBackground: '#1b1f24',
      fontFamily:
        'Aptos, Segoe UI Variable, MiSans, HarmonyOS Sans SC, Noto Sans SC, sans-serif',
      lineColor: '#8aa0b8',
      mainBkg: '#2a313c',
      nodeBorder: '#5b8def',
      nodeTextColor: '#e8edf4',
      primaryBorderColor: '#5b8def',
      primaryColor: '#2a313c',
      primaryTextColor: '#e8edf4',
      secondaryColor: '#243044',
      tertiaryColor: '#1f2733',
      titleColor: '#e8edf4',
    };
  }

  return {
    background: '#ffffff',
    clusterBkg: '#f4f7fb',
    clusterBorder: '#d5deea',
    edgeLabelBackground: '#ffffff',
    fontFamily:
      'Aptos, Segoe UI Variable, MiSans, HarmonyOS Sans SC, Noto Sans SC, sans-serif',
    lineColor: '#5b6b7c',
    mainBkg: '#f7f9fc',
    nodeBorder: '#0a66d8',
    nodeTextColor: '#171a1f',
    primaryBorderColor: '#0a66d8',
    primaryColor: '#eef4fc',
    primaryTextColor: '#171a1f',
    secondaryColor: '#f3f5f7',
    tertiaryColor: '#ffffff',
    titleColor: '#171a1f',
  };
}
