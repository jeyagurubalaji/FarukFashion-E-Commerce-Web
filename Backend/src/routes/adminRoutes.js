import { Router } from 'express';
import {
  getDashboardStats,
  getAllOrders,
  updateOrderStatus,
  updateOrder,
  deleteOrder,
  getCustomers,
  updateCustomer,
  deleteCustomer,
} from '../controllers/adminController.js';
import {
  getAdminProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import {
  getAdminOffers,
  createOffer,
  updateOffer,
  deleteOffer,
} from '../controllers/offerController.js';
import {
  getAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js';
import { uploadMiddleware, handleFileUpload } from '../controllers/uploadController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect, adminOnly);

// Dashboard aliases
router.get('/dashboard', getDashboardStats);
router.get('/stats', getDashboardStats);

// Admin Products CRUD
router.get('/products', getAdminProducts);
router.post('/products', createProduct);
router.put('/products/:id', updateProduct);
router.delete('/products/:id', deleteProduct);
router.post('/products/:id/delete', deleteProduct);

// Admin Categories CRUD
router.get('/categories', getAdminCategories);
router.post('/categories', createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);
router.post('/categories/:id/delete', deleteCategory);

// Admin Offers CRUD
router.get('/offers', getAdminOffers);
router.post('/offers', createOffer);
router.put('/offers/:id', updateOffer);
router.delete('/offers/:id', deleteOffer);
router.post('/offers/:id/delete', deleteOffer);

// Admin Orders
router.get('/orders', getAllOrders);
router.put('/orders/:id', updateOrder);
router.put('/orders/:id/status', updateOrderStatus);
router.patch('/orders/:id/status', updateOrderStatus);
router.delete('/orders/:id', deleteOrder);
router.post('/orders/:id/delete', deleteOrder);

// Admin Customers / Users
router.get('/customers', getCustomers);
router.get('/users', getCustomers);
router.put('/customers/:id', updateCustomer);
router.delete('/customers/:id', deleteCustomer);
router.post('/customers/:id/delete', deleteCustomer);

// Admin Upload image
router.post('/upload/image', uploadMiddleware.single('file'), handleFileUpload);

export default router;