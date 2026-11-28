// ============================================================
// Food Menu Data & Supabase Sync Helper
// Three required categories: Snacks, Food, Lunch
// ============================================================

const DEFAULT_MENU_ITEMS = [
  // Snacks
  { id: 1, name: "Crispy Samosa (2 pcs)", category: "Snacks", price: 25, image_url: "images/samosa.svg", is_available: true },
  { id: 2, name: "Veg Puff", category: "Snacks", price: 20, image_url: "images/veg-puff.svg", is_available: true },
  { id: 3, name: "Masala Chai", category: "Snacks", price: 15, image_url: "images/masala-chai.svg", is_available: true },
  { id: 4, name: "Grilled Veg Sandwich", category: "Snacks", price: 40, image_url: "images/sandwich.svg", is_available: true },

  // Food
  { id: 5, name: "Masala Dosa", category: "Food", price: 50, image_url: "images/masala-dosa.svg", is_available: true },
  { id: 6, name: "Idli Vada Combo", category: "Food", price: 40, image_url: "images/idli-vada.svg", is_available: true },
  { id: 7, name: "Veg Fried Rice", category: "Food", price: 65, image_url: "images/veg-fried-rice.svg", is_available: true },
  { id: 8, name: "Paneer Roll", category: "Food", price: 60, image_url: "images/paneer-roll.svg", is_available: true },

  // Lunch
  { id: 9, name: "Mini South Indian Meals", category: "Lunch", price: 80, image_url: "images/mini-meals.svg", is_available: true },
  { id: 10, name: "Veg Biryani with Raita", category: "Lunch", price: 90, image_url: "images/veg-biryani.svg", is_available: true },
  { id: 11, name: "Curd Rice & Pickle", category: "Lunch", price: 45, image_url: "images/curd-rice.svg", is_available: true },
  { id: 12, name: "Chapati & Veg Kurma", category: "Lunch", price: 55, image_url: "images/chapati-kurma.svg", is_available: true }
];

// Load menu items from Supabase `menu_items` table so availability is always live.
// Falls back to DEFAULT_MENU_ITEMS if `menu_items` table has not been created yet.
async function fetchLiveMenuItems() {
  try {
    const { data, error } = await supabaseClient
      .from("menu_items")
      .select("id, name, category, price, image_url, is_available")
      .order("id", { ascending: true });

    if (error || !data || data.length === 0) {
      return DEFAULT_MENU_ITEMS.map((item) => ({ ...item }));
    }

    return data;
  } catch (err) {
    console.warn("Using default menu list:", err.message);
    return DEFAULT_MENU_ITEMS.map((item) => ({ ...item }));
  }
}
