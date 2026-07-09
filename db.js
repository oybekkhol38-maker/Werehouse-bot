const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "../data/products.json");

function readProducts() {
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, "[]");
  }

  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function saveProducts(products) {
  fs.writeFileSync(filePath, JSON.stringify(products, null, 2));
}

function findProduct(code) {
  return readProducts().find(
    product => product.code.toLowerCase() === code.toLowerCase()
  );
}

function addProduct(product) {
  const products = readProducts();

  if (findProduct(product.code)) {
    throw new Error("Bu kod bilan tovar mavjud");
  }

  products.push(product);
  saveProducts(products);
}

function deleteProduct(code) {
  const products = readProducts();
  const filtered = products.filter(
    product => product.code.toLowerCase() !== code.toLowerCase()
  );

  saveProducts(filtered);
  return products.length !== filtered.length;
}

function updateProduct(code, updates) {
  const products = readProducts();
  const index = products.findIndex(
    product => product.code.toLowerCase() === code.toLowerCase()
  );

  if (index === -1) return null;

  products[index] = { ...products[index], ...updates };
  saveProducts(products);

  return products[index];
}

module.exports = {
  findProduct,
  addProduct,
  deleteProduct,
  updateProduct
};