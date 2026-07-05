export const themes = {
  dark: {
    primary: "cyan",
    primaryBg: "#1a1a2e",
    success: "green",
    warning: "yellow",
    error: "red",
    dim: "dim",
    border: "dim",
    highlight: "white",
  },
  light: {
    primary: "blue",
    primaryBg: "#f5f5ff",
    success: "green",
    warning: "orange",
    error: "red",
    dim: "gray",
    border: "gray",
    highlight: "black",
  },
  neon: {
    primary: "#ff00ff",
    primaryBg: "#000000",
    success: "#00ff88",
    warning: "#ffaa00",
    error: "#ff0044",
    dim: "#555555",
    border: "#ff00ff",
    highlight: "#ffffff",
  },
};

export function getTheme(name) {
  return themes[name] || themes.dark;
}
