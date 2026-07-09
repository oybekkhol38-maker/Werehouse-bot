const { Telegraf, Markup, session } = require("telegraf");
const { botToken, adminPassword } = require("./config");
const { mainMenu, adminMenu } = require("./keyboards");
const {
  findProduct,
  addProduct,
  deleteProduct,
  updateProduct
} = require("./db");

if (!botToken) throw new Error("BOT_TOKEN .env faylda yo'q");
if (!adminPassword) throw new Error("ADMIN_PASSWORD .env faylda yo'q");

const bot = new Telegraf(botToken);

bot.use(session());

function formatProduct(product) {
  return [
    `Nomi: ${product.name}`,
    `Kodi: ${product.code}`,
    `Miqdori: ${product.quantity}`,
    `Narxi: ${product.price || 0}`
  ].join("\n");
}

function isAdmin(ctx) {
  return ctx.session && ctx.session.isAdmin;
}

function requireAdmin(ctx) {
  if (!isAdmin(ctx)) {
    ctx.reply("Admin panel uchun /admin buyrug'i orqali parol kiriting.");
    return false;
  }

  return true;
}

bot.start(ctx => {
  ctx.reply("Ombor botiga xush kelibsiz.", mainMenu);
});

bot.hears("Asosiy menyu", ctx => {
  ctx.reply("Asosiy menyu.", mainMenu);
});

bot.hears("Tovarni qidirish", ctx => {
  ctx.session.action = "search";
  ctx.reply("Tovar kodini kiriting:", Markup.removeKeyboard());
});

bot.command("admin", ctx => {
  ctx.session.action = "admin_password";
  ctx.reply("Admin parolini kiriting:", Markup.removeKeyboard());
});

bot.hears("Tovarni qo'shish", ctx => {
  if (!requireAdmin(ctx)) return;

  ctx.session.action = "add_name";
  ctx.session.newProduct = {};
  ctx.reply("Tovar nomini kiriting:");
});

bot.hears("Tovarni o'chirish", ctx => {
  if (!requireAdmin(ctx)) return;

  ctx.session.action = "delete_product";
  ctx.reply("O'chiriladigan tovar kodini kiriting:");
});

bot.hears("Tovarni tahrirlash", ctx => {
  if (!requireAdmin(ctx)) return;

  ctx.session.action = "edit_code";
  ctx.reply("Tahrirlanadigan tovar kodini kiriting:");
});

bot.on("text", async ctx => {
  const text = ctx.message.text.trim();
  const action = ctx.session.action;

  if (action === "admin_password") {
    if (text === adminPassword) {
      ctx.session.isAdmin = true;
      ctx.session.action = null;
      return ctx.reply("Admin panel ochildi.", adminMenu);
    }

    ctx.session.action = null;
    return ctx.reply("Parol noto'g'ri.", mainMenu);
  }

  if (action === "search") {
    const product = findProduct(text);
    ctx.session.action = null;

    if (!product) {
      return ctx.reply("Bu kod bo'yicha tovar topilmadi.", mainMenu);
    }

    const caption = formatProduct(product);

    if (product.imageUrl) {
      try {
        await ctx.replyWithPhoto(product.imageUrl, { caption });
      } catch {
        await ctx.reply(`${caption}\n\nRasm URL noto'g'ri bo'lishi mumkin.`);
      }
    } else {
      await ctx.reply(caption);
    }

    return ctx.reply("Asosiy menyu.", mainMenu);
  }

  if (action === "add_name") {
    ctx.session.newProduct.name = text;
    ctx.session.action = "add_image";
    return ctx.reply("Rasm URL manzilini kiriting:");
  }

  if (action === "add_image") {
    ctx.session.newProduct.imageUrl = text;
    ctx.session.action = "add_code";
    return ctx.reply("Tovar kodini kiriting:");
  }

  if (action === "add_code") {
    ctx.session.newProduct.code = text;
    ctx.session.action = "add_quantity";
    return ctx.reply("Miqdorini kiriting:");
  }

  if (action === "add_quantity") {
    const quantity = Number(text);

    if (!Number.isInteger(quantity) || quantity < 0) {
      return ctx.reply("Miqdor musbat butun son bo'lishi kerak.");
    }

    ctx.session.newProduct.quantity = quantity;
    ctx.session.action = "add_price";
    return ctx.reply("Narxini kiriting:");
  }

  if (action === "add_price") {
    const price = Number(text);

    if (Number.isNaN(price) || price < 0) {
      return ctx.reply("Narx musbat son bo'lishi kerak.");
    }

    ctx.session.newProduct.price = price;

    try {
      addProduct(ctx.session.newProduct);
      ctx.session.newProduct = null;
      ctx.session.action = null;
      return ctx.reply("Tovar qo'shildi.", adminMenu);
    } catch (error) {
      ctx.session.action = null;
      return ctx.reply(error.message, adminMenu);
    }
  }

  if (action === "delete_product") {
    const deleted = deleteProduct(text);
    ctx.session.action = null;

    return ctx.reply(
      deleted ? "Tovar o'chirildi." : "Bu kod bo'yicha tovar topilmadi.",
      adminMenu
    );
  }

  if (action === "edit_code") {
    const product = findProduct(text);

    if (!product) {
      ctx.session.action = null;
      return ctx.reply("Bu kod bo'yicha tovar topilmadi.", adminMenu);
    }

    ctx.session.editCode = text;
    ctx.session.action = "edit_field";

    return ctx.reply(
      `Tovar topildi:\n\n${formatProduct(product)}\n\nNimani tahrirlaysiz?`,
      Markup.keyboard([
        ["Nom"],
        ["Miqdor"],
        ["Narx"],
        ["Bekor qilish"]
      ]).resize()
    );
  }

  if (action === "edit_field") {
    if (text === "Bekor qilish") {
      ctx.session.action = null;
      return ctx.reply("Tahrirlash bekor qilindi.", adminMenu);
    }

    const allowedFields = {
      Nom: "name",
      Miqdor: "quantity",
      Narx: "price"
    };

    if (!allowedFields[text]) {
      return ctx.reply("Nom, Miqdor yoki Narx tugmasini tanlang.");
    }

    ctx.session.editField = allowedFields[text];
    ctx.session.action = "edit_value";

    return ctx.reply("Yangi qiymatni kiriting:", Markup.removeKeyboard());
  }

  if (action === "edit_value") {
    const field = ctx.session.editField;
    let value = text;

    if (field === "quantity") {
      value = Number(text);

      if (!Number.isInteger(value) || value < 0) {
        return ctx.reply("Miqdor musbat butun son bo'lishi kerak.");
      }
    }

    if (field === "price") {
      value = Number(text);

      if (Number.isNaN(value) || value < 0) {
        return ctx.reply("Narx musbat son bo'lishi kerak.");
      }
    }

    const updated = updateProduct(ctx.session.editCode, {
      [field]: value
    });

    ctx.session.action = null;
    ctx.session.editCode = null;
    ctx.session.editField = null;

    return ctx.reply(
      updated
        ? `Tovar yangilandi:\n\n${formatProduct(updated)}`
        : "Tovar topilmadi.",
      adminMenu
    );
  }

  ctx.reply("Menyudan kerakli bo'limni tanlang.", mainMenu);
});

bot.launch();

console.log("Bot ishga tushdi.");
