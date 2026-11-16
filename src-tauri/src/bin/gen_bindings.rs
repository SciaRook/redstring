// Generates src/bindings.ts from the Rust command surface.
// Run from src-tauri with: cargo run --bin gen_bindings
fn main() {
  redstring_lib::export_bindings().expect("failed to export typescript bindings");
  println!("wrote ../src/bindings.ts");
}
