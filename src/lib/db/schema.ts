import { pgTable, uuid, varchar, text, decimal, boolean, integer, timestamp, unique } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

// Categories table
export const categories = pgTable('categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  description: text('description'),
  hero: text('hero'), // Hero text for category pages
  productType: varchar('product_type', { length: 50 }).default('resin').notNull(), // 'resin', 'crochet', '3d-print'
  featured: boolean('featured').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
})

// Products table
export const products = pgTable('products', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  description: text('description').notNull(),
  price: varchar('price', { length: 20 }).notNull(), // Store as string like "$35" to match current format
  categoryId: uuid('category_id').references(() => categories.id).notNull(),
  image: varchar('image', { length: 500 }).notNull(), // Image description/placeholder text
  imageUrl: varchar('image_url', { length: 500 }), // Optional: actual image URL for future use
  inStock: boolean('in_stock').default(true).notNull(),
  featured: boolean('featured').default(false).notNull(),
  inventoryCount: integer('inventory_count').default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
})

// Custom orders table
export const customOrders = pgTable('custom_orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 20 }).notNull(),
  description: text('description').notNull(),
  status: varchar('status', { length: 20 }).default('pending').notNull(), // pending, in_progress, completed, cancelled
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
})

// Site settings table
export const siteSettings = pgTable('site_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  springSaleActive: boolean('spring_sale_active').default(false).notNull(),
  holidaySaleActive: boolean('holiday_sale_active').default(false).notNull(),
  salePercentage: decimal('sale_percentage', { precision: 5, scale: 2 }).default('50.00').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
})

// Deals table
export const deals = pgTable('deals', {
  id: uuid('id').defaultRandom().primaryKey(),
  categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'cascade' }).notNull(),
  quantity: integer('quantity').notNull(),
  bundlePrice: decimal('bundle_price', { precision: 10, scale: 2 }).notNull(),
  active: boolean('active').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull()
}, (table) => ({
  uniqueCategory: unique().on(table.categoryId)
}))

// Relations
export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
  deals: many(deals)
}))

export const dealsRelations = relations(deals, ({ one }) => ({
  category: one(categories, {
    fields: [deals.categoryId],
    references: [categories.id]
  })
}))

export const productsRelations = relations(products, ({ one }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id]
  })
}))