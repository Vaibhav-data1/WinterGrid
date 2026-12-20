// Lucide publishes types at the package root, but not for individual icon files.
declare module "lucide-react/dist/esm/icons/*.js" {
  const icon: import("lucide-react").LucideIcon;
  export default icon;
}
