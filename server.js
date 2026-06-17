const fs = require("fs");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");

const root = __dirname;
const port = process.env.PORT || 3000;
const isRailway = Boolean(process.env.RAILWAY_ENVIRONMENT);
const authUsername = process.env.APP_USERNAME || (isRailway ? null : "admin");
const authPassword = process.env.APP_PASSWORD || (isRailway ? null : "admin123");
const sessionSecret = process.env.SESSION_SECRET || (isRailway ? null : "local-development-session-secret");
const sessionCookieName = "restaurant_session";
const sessionDurationSeconds = 8 * 60 * 60;
const databaseUrl = process.env.DATABASE_URL;
const pool = databaseUrl
  ? new Pool({
      connectionString: databaseUrl,
      ssl: { rejectUnauthorized: false }
    })
  : null;
let schemaReady = false;

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function parseCookies(cookieHeader = "") {
  return cookieHeader.split(";").reduce((cookies, part) => {
    const [rawName, ...rawValue] = part.trim().split("=");
    if (!rawName) {
      return cookies;
    }

    cookies[rawName] = decodeURIComponent(rawValue.join("="));
    return cookies;
  }, {});
}

function base64url(input) {
  return Buffer.from(input).toString("base64url");
}

function signPayload(payload) {
  return crypto
    .createHmac("sha256", sessionSecret)
    .update(payload)
    .digest("base64url");
}

function timingSafeEqualString(left, right) {
  const leftBuffer = Buffer.from(left || "");
  const rightBuffer = Buffer.from(right || "");

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function createSessionToken(username) {
  const payload = base64url(JSON.stringify({
    username,
    exp: Math.floor(Date.now() / 1000) + sessionDurationSeconds
  }));
  const signature = signPayload(payload);

  return `${payload}.${signature}`;
}

function verifySessionToken(token) {
  if (!token || !sessionSecret) {
    return null;
  }

  const [payload, signature] = token.split(".");

  if (!payload || !signature || !timingSafeEqualString(signature, signPayload(payload))) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));

    if (!session.exp || session.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

function getSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies[sessionCookieName]);
}

function getCookieSecurity(req) {
  const forwardedProto = req.headers["x-forwarded-proto"];
  return isRailway || forwardedProto === "https" ? "; Secure" : "";
}

function setSessionCookie(req, res, token) {
  res.setHeader(
    "Set-Cookie",
    `${sessionCookieName}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${sessionDurationSeconds}; SameSite=Lax${getCookieSecurity(req)}`
  );
}

function clearSessionCookie(req, res) {
  res.setHeader(
    "Set-Cookie",
    `${sessionCookieName}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${getCookieSecurity(req)}`
  );
}

function requireAuth(req, res) {
  const session = getSession(req);

  if (!session) {
    sendJson(res, 401, { error: "Authentication required" });
    return null;
  }

  return session;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (!body) {
        resolve(null);
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });

    req.on("error", reject);
  });
}

async function ensureSchema() {
  if (!pool || schemaReady) {
    return;
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE SEQUENCE IF NOT EXISTS order_bill_id_seq START WITH 1001;
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS menu_items (
        id SERIAL PRIMARY KEY,
        name text NOT NULL,
        name_si text,
        category text NOT NULL,
        price numeric NOT NULL,
        price_large numeric,
        description text,
        status text NOT NULL DEFAULT 'available'
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        bill_id text UNIQUE NOT NULL DEFAULT ('ORD-' || nextval('order_bill_id_seq')),
        customer text,
        type text NOT NULL,
        spot text NOT NULL,
        subtotal numeric NOT NULL,
        service_charge numeric NOT NULL,
        tax numeric NOT NULL,
        discount_amount numeric NOT NULL,
        discount_type text,
        discount_value numeric,
        split_guests integer,
        total numeric NOT NULL,
        status text NOT NULL DEFAULT 'kitchen',
        payment_method text,
        cash_received numeric,
        balance_change numeric,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id SERIAL PRIMARY KEY,
        order_id integer REFERENCES orders(id) ON DELETE CASCADE,
        menu_id integer,
        name text NOT NULL,
        name_si text,
        portion text NOT NULL,
        price numeric NOT NULL,
        quantity integer NOT NULL,
        notes text
      );
    `);

    const menuCheck = await client.query("SELECT COUNT(*) FROM menu_items");
    if (parseInt(menuCheck.rows[0].count, 10) === 0) {
      const defaultMenu = [
        {
          name: "Cheese Kottu",
          nameSi: "චීස් කොත්තු",
          category: "Kottu",
          price: 850,
          priceLarge: 1250,
          description: "Sri Lankan street favorite with chopped parotta, fresh veggies, spices, and loaded with rich creamy cheese sauce."
        },
        {
          name: "Egg Kottu",
          nameSi: "බිත්තර කොත්තු",
          category: "Kottu",
          price: 650,
          priceLarge: null,
          description: "Classic street-style egg kottu tossed with freshly shredded vegetables and aromatic curry gravy."
        },
        {
          name: "Roast Chicken Kottu",
          nameSi: "රෝස්ට් චිකන් කොත්තු",
          category: "Kottu",
          price: 800,
          priceLarge: 1150,
          description: "Crispy shredded roast chicken mixed with spicy stir-fried parotta flakes, onions, and chili paste."
        },
        {
          name: "Chicken Biryani",
          nameSi: "චිකන් බිරියානි",
          category: "Rice Dishes",
          price: 950,
          priceLarge: 1400,
          description: "Fragrant basmati rice cooked with whole spices, served with a spiced chicken leg, boiled egg, minchi sambol, and raita."
        },
        {
          name: "Devilled Chicken Fried Rice",
          nameSi: "ඩෙවල් චිකන් ෆ්‍රයිඩ් රයිස්",
          category: "Rice Dishes",
          price: 850,
          priceLarge: 1200,
          description: "Wok-fried rice tossed with egg and veggies, topped with a generous portion of sweet and spicy devilled chicken."
        },
        {
          name: "Egg Fried Rice",
          nameSi: "බිත්තර ෆ්‍රයිඩ් රයිස්",
          category: "Rice Dishes",
          price: 600,
          priceLarge: 850,
          description: "Light and fluffy wok-fried rice with farm eggs, spring onions, and carrots. Served with chili paste."
        },
        {
          name: "Hot Butter Cuttlefish",
          nameSi: "හොට් බටර් කැටල්ෆිෂ්",
          category: "Appetizers",
          price: 1300,
          priceLarge: null,
          description: "Crispy batter-fried cuttlefish rings tossed in butter, spring onions, dried chilies, and local spices. Highly recommended!"
        },
        {
          name: "Devilled Chicken Portion",
          nameSi: "ඩෙවල් චිකන් පෝෂන්",
          category: "Appetizers",
          price: 900,
          priceLarge: null,
          description: "Tender chicken chunks fried and cooked with capsicums, onions, tomatoes, and home-made spicy devilled sauce."
        },
        {
          name: "Watalappan",
          nameSi: "වටලප්පන්",
          category: "Desserts",
          price: 250,
          priceLarge: null,
          description: "Traditional Sri Lankan steamed custard made of rich coconut milk, jaggery, nutmeg, and cardamom. Topped with cashews."
        },
        {
          name: "Ginger Beer (EGB)",
          nameSi: "ඉඟුරු බීර",
          category: "Beverages",
          price: 180,
          priceLarge: null,
          description: "Refreshing carbonated authentic Sri Lankan ginger beer drink."
        },
        {
          name: "Fresh Woodapple Juice",
          nameSi: "දිවුල් ජූස්",
          category: "Beverages",
          price: 220,
          priceLarge: null,
          description: "Creamy, sweet and sour juice blended from local woodapple pulp, coconut milk, and a touch of sweetness."
        }
      ];

      for (const item of defaultMenu) {
        await client.query(
          `INSERT INTO menu_items (name, name_si, category, price, price_large, description)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [item.name, item.nameSi, item.category, item.price, item.priceLarge, item.description]
        );
      }
    }

    await client.query("COMMIT");
    schemaReady = true;
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error setting up database schema:", error);
    throw error;
  } finally {
    client.release();
  }
}

async function handleApi(req, res, pathname) {
  if (pathname === "/api/health") {
    sendJson(res, 200, { ok: true, database: Boolean(pool), auth: Boolean(authUsername && authPassword && sessionSecret) });
    return true;
  }

  if (pathname === "/api/session") {
    const session = getSession(req);

    if (!session) {
      sendJson(res, 401, { authenticated: false });
      return true;
    }

    sendJson(res, 200, { authenticated: true, username: session.username });
    return true;
  }

  if (pathname === "/api/login") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed" });
      return true;
    }

    if (!authUsername || !authPassword || !sessionSecret) {
      sendJson(res, 503, { error: "Login is not configured" });
      return true;
    }

    const payload = await readJsonBody(req);
    const username = payload && typeof payload.username === "string" ? payload.username : "";
    const password = payload && typeof payload.password === "string" ? payload.password : "";
    const valid =
      timingSafeEqualString(username, authUsername) &&
      timingSafeEqualString(password, authPassword);

    if (!valid) {
      sendJson(res, 401, { error: "Invalid username or password" });
      return true;
    }

    setSessionCookie(req, res, createSessionToken(authUsername));
    sendJson(res, 200, { authenticated: true, username: authUsername });
    return true;
  }

  if (pathname === "/api/logout") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed" });
      return true;
    }

    clearSessionCookie(req, res);
    sendJson(res, 200, { ok: true });
    return true;
  }

  // Auth requirement for all remaining endpoints
  if (!requireAuth(req, res)) {
    return true;
  }

  const menuMatch = pathname.match(/^\/api\/menu\/(\d+)$/);
  const orderStatusMatch = pathname.match(/^\/api\/orders\/(\d+)\/status$/);

  // --- MENU MANAGEMENT ENDPOINTS ---
  if (pathname === "/api/menu" && req.method === "GET") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();
    const result = await pool.query("SELECT * FROM menu_items ORDER BY id ASC");
    sendJson(res, 200, result.rows);
    return true;
  }

  if (pathname === "/api/menu" && req.method === "POST") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();
    const body = await readJsonBody(req);
    if (!body || !body.name || !body.price || !body.category) {
      sendJson(res, 400, { error: "Missing required menu item fields" });
      return true;
    }
    const result = await pool.query(
      `INSERT INTO menu_items (name, name_si, category, price, price_large, description, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        body.name,
        body.nameSi || null,
        body.category,
        body.price,
        body.priceLarge !== undefined ? body.priceLarge : null,
        body.description || "",
        body.status || "available"
      ]
    );
    sendJson(res, 201, result.rows[0]);
    return true;
  }

  if (menuMatch && req.method === "PUT") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();
    const itemId = parseInt(menuMatch[1], 10);
    const body = await readJsonBody(req);
    if (!body) {
      sendJson(res, 400, { error: "Missing update payload" });
      return true;
    }
    const result = await pool.query(
      `UPDATE menu_items
       SET name = $1, name_si = $2, category = $3, price = $4, price_large = $5, description = $6, status = $7
       WHERE id = $8 RETURNING *`,
      [
        body.name,
        body.nameSi || null,
        body.category,
        body.price,
        body.priceLarge !== undefined ? body.priceLarge : null,
        body.description || "",
        body.status || "available",
        itemId
      ]
    );
    if (result.rowCount === 0) {
      sendJson(res, 404, { error: "Menu item not found" });
      return true;
    }
    sendJson(res, 200, result.rows[0]);
    return true;
  }

  if (menuMatch && req.method === "DELETE") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();
    const itemId = parseInt(menuMatch[1], 10);
    const result = await pool.query("DELETE FROM menu_items WHERE id = $1 RETURNING *", [itemId]);
    if (result.rowCount === 0) {
      sendJson(res, 404, { error: "Menu item not found" });
      return true;
    }
    sendJson(res, 200, { ok: true, deleted: result.rows[0] });
    return true;
  }

  // --- ORDER MANAGEMENT ENDPOINTS ---
  if (pathname === "/api/orders" && req.method === "GET") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();
    const ordersResult = await pool.query(
      "SELECT * FROM orders WHERE status != 'completed' ORDER BY created_at ASC"
    );
    if (ordersResult.rows.length === 0) {
      sendJson(res, 200, []);
      return true;
    }

    const orderIds = ordersResult.rows.map(row => row.id);
    const itemsResult = await pool.query(
      "SELECT * FROM order_items WHERE order_id = ANY($1) ORDER BY id ASC",
      [orderIds]
    );

    const itemsMap = {};
    itemsResult.rows.forEach(item => {
      if (!itemsMap[item.order_id]) {
        itemsMap[item.order_id] = [];
      }
      itemsMap[item.order_id].push({
        id: `${item.menu_id}_${item.portion}`,
        menuId: item.menu_id,
        name: item.name,
        nameSi: item.name_si,
        portion: item.portion,
        price: parseFloat(item.price),
        quantity: parseInt(item.quantity, 10),
        notes: item.notes || ""
      });
    });

    const orders = ordersResult.rows.map(row => ({
      id: row.id,
      billId: row.bill_id,
      time: row.created_at.toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'}),
      date: row.created_at.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}),
      timestamp: row.created_at.getTime(),
      customer: row.customer || "",
      type: row.type,
      spot: row.spot,
      subtotal: parseFloat(row.subtotal),
      serviceCharge: parseFloat(row.service_charge),
      tax: parseFloat(row.tax),
      discountAmount: parseFloat(row.discount_amount),
      discount: {
        type: row.discount_type || "percent",
        value: parseFloat(row.discount_value || 0)
      },
      splitGuests: row.split_guests,
      total: parseFloat(row.total),
      status: row.status,
      paymentMethod: row.payment_method,
      cashReceived: row.cash_received ? parseFloat(row.cash_received) : null,
      balanceChange: row.balance_change ? parseFloat(row.balance_change) : null,
      items: itemsMap[row.id] || []
    }));

    sendJson(res, 200, orders);
    return true;
  }

  if (pathname === "/api/orders" && req.method === "POST") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();
    const body = await readJsonBody(req);
    if (!body || !body.items || !body.type || !body.spot) {
      sendJson(res, 400, { error: "Missing required order fields" });
      return true;
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      
      const orderRes = await client.query(
        `INSERT INTO orders (
           customer, type, spot, subtotal, service_charge, tax, 
           discount_amount, discount_type, discount_value, split_guests, total, 
           status, payment_method, cash_received, balance_change
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         RETURNING *`,
        [
          body.customer || null,
          body.type,
          body.spot,
          body.subtotal || 0,
          body.serviceCharge || 0,
          body.tax || 0,
          body.discountAmount || 0,
          body.discount ? body.discount.type : null,
          body.discount ? body.discount.value : null,
          body.splitGuests || null,
          body.total || 0,
          body.status || "kitchen",
          body.paymentMethod || null,
          body.cashReceived || null,
          body.balanceChange || null
        ]
      );
      
      const orderId = orderRes.rows[0].id;
      
      for (const item of body.items) {
        await client.query(
          `INSERT INTO order_items (order_id, menu_id, name, name_si, portion, price, quantity, notes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            orderId,
            item.menuId || null,
            item.name,
            item.nameSi || null,
            item.portion || "regular",
            item.price,
            item.quantity,
            item.notes || null
          ]
        );
      }

      await client.query("COMMIT");
      
      const createdOrder = orderRes.rows[0];
      sendJson(res, 201, {
        id: createdOrder.id,
        billId: createdOrder.bill_id,
        status: createdOrder.status,
        timestamp: createdOrder.created_at.getTime()
      });
      return true;
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Error creating order:", err);
      sendJson(res, 500, { error: "Failed to create order" });
      return true;
    } finally {
      client.release();
    }
  }

  if (orderStatusMatch && req.method === "PUT") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();
    const orderId = parseInt(orderStatusMatch[1], 10);
    const body = await readJsonBody(req);
    if (!body || !body.status) {
      sendJson(res, 400, { error: "Missing status field" });
      return true;
    }

    const result = await pool.query(
      `UPDATE orders
       SET status = $1, payment_method = COALESCE($2, payment_method),
           cash_received = COALESCE($3, cash_received), balance_change = COALESCE($4, balance_change),
           updated_at = now()
       WHERE id = $5 RETURNING *`,
      [
        body.status,
        body.paymentMethod || null,
        body.cashReceived !== undefined ? body.cashReceived : null,
        body.balanceChange !== undefined ? body.balanceChange : null,
        orderId
      ]
    );

    if (result.rowCount === 0) {
      sendJson(res, 404, { error: "Order not found" });
      return true;
    }

    sendJson(res, 200, { ok: true, order: result.rows[0] });
    return true;
  }

  // --- REPORTING ENDPOINTS ---
  if (pathname === "/api/reports/today" && req.method === "GET") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();

    const urlParams = new URL(req.url, "http://localhost").searchParams;
    const startParam = parseFloat(urlParams.get("start"));
    const startOfDay = !isNaN(startParam) ? new Date(startParam) : new Date();
    if (isNaN(startParam)) {
      startOfDay.setHours(0, 0, 0, 0);
    }

    const ordersResult = await pool.query(
      "SELECT * FROM orders WHERE status = 'completed' AND created_at >= $1 ORDER BY created_at ASC",
      [startOfDay]
    );

    if (ordersResult.rows.length === 0) {
      sendJson(res, 200, []);
      return true;
    }

    const orderIds = ordersResult.rows.map(row => row.id);
    const itemsResult = await pool.query(
      "SELECT * FROM order_items WHERE order_id = ANY($1) ORDER BY id ASC",
      [orderIds]
    );

    const itemsMap = {};
    itemsResult.rows.forEach(item => {
      if (!itemsMap[item.order_id]) {
        itemsMap[item.order_id] = [];
      }
      itemsMap[item.order_id].push({
        id: `${item.menu_id}_${item.portion}`,
        menuId: item.menu_id,
        name: item.name,
        nameSi: item.name_si,
        portion: item.portion,
        price: parseFloat(item.price),
        quantity: parseInt(item.quantity, 10),
        notes: item.notes || ""
      });
    });

    const orders = ordersResult.rows.map(row => ({
      id: row.id,
      billId: row.bill_id,
      time: row.created_at.toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'}),
      date: row.created_at.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}),
      timestamp: row.created_at.getTime(),
      customer: row.customer || "",
      type: row.type,
      spot: row.spot,
      subtotal: parseFloat(row.subtotal),
      serviceCharge: parseFloat(row.service_charge),
      tax: parseFloat(row.tax),
      discountAmount: parseFloat(row.discount_amount),
      discount: {
        type: row.discount_type || "percent",
        value: parseFloat(row.discount_value || 0)
      },
      splitGuests: row.split_guests,
      total: parseFloat(row.total),
      status: row.status,
      paymentMethod: row.payment_method,
      cashReceived: row.cash_received ? parseFloat(row.cash_received) : null,
      balanceChange: row.balance_change ? parseFloat(row.balance_change) : null,
      items: itemsMap[row.id] || []
    }));

    sendJson(res, 200, orders);
    return true;
  }

  if (pathname === "/api/reports/today" && req.method === "DELETE") {
    if (!pool) {
      sendJson(res, 503, { error: "DATABASE_URL is not configured" });
      return true;
    }
    await ensureSchema();
    const body = await readJsonBody(req);
    const password = body && typeof body.password === "string" ? body.password : "";
    const valid = timingSafeEqualString(password, authPassword);
    
    if (!valid) {
      sendJson(res, 401, { error: "Invalid manager password" });
      return true;
    }

    const startParam = body && parseFloat(body.start);
    const startOfDay = !isNaN(startParam) ? new Date(startParam) : new Date();
    if (isNaN(startParam)) {
      startOfDay.setHours(0, 0, 0, 0);
    }

    const result = await pool.query(
      "DELETE FROM orders WHERE status = 'completed' AND created_at >= $1 RETURNING id",
      [startOfDay]
    );

    sendJson(res, 200, { ok: true, count: result.rowCount });
    return true;
  }

  sendJson(res, 404, { error: "API route not found" });
  return true;
}

function resolveRequestPath(requestUrl) {
  const pathname = decodeURIComponent(new URL(requestUrl, "http://localhost").pathname);
  const requestedPath = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = path.resolve(root, requestedPath);

  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    return null;
  }

  return filePath;
}

const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);

    if (pathname.startsWith("/api/")) {
      await handleApi(req, res, pathname);
      return;
    }

    const filePath = resolveRequestPath(req.url);

    if (!filePath) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    fs.readFile(filePath, (error, data) => {
      if (error) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }

      res.writeHead(200, {
        "Content-Type": contentTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream"
      });
      res.end(data);
    });
  } catch (error) {
    console.error(error);
    sendJson(res, 500, { error: "Internal server error" });
  }
});

server.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
