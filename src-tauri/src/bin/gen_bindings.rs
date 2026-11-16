// Run after changing any command or boundary type to refresh src/bindings.ts.
fn main() {
  redstring_lib::export_bindings().expect("failed to export typescript bindings");
  println!("wrote ../src/bindings.ts");
}
