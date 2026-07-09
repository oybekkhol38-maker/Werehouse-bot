const { Markup } = require("telegraf");

const mainMenu = Markup.keyboard([
  ["Tovarni qidirish"]
]).resize();

const adminMenu = Markup.keyboard([
  ["Tovarni qo'shish"],
  ["Tovarni o'chirish"],
  ["Tovarni tahrirlash"],
  ["Asosiy menyu"]
]).resize();

module.exports = {
  mainMenu,
  adminMenu
};