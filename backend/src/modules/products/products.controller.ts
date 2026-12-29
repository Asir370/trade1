import { Request, Response, NextFunction } from 'express';
import {
  bulkCreateProductsService,
  createProductService,
  deleteProductService,
  getProductByIdService,
  importProductsFromExcelBase64,
  listProductsService,
  updateProductService,
} from './products.service';
import { sendSuccess } from '../../utils/response';

export function listProductsController(req: Request, res: Response, next: NextFunction) {
  try {
    const products = listProductsService({
      search: req.query.search as string | undefined,
      category: req.query.category as string | undefined,
      status: req.query.status as string | undefined,
    });
    sendSuccess(res, products, 'Products retrieved');
  } catch (err) {
    next(err);
  }
}

export function getProductController(req: Request, res: Response, next: NextFunction) {
  try {
    sendSuccess(res, getProductByIdService(String(req.params.id)), 'Product retrieved');
  } catch (err) {
    next(err);
  }
}

export function createProductController(req: Request, res: Response, next: NextFunction) {
  try {
    const product = createProductService(req.body, req.user!);
    sendSuccess(res, product, 'Product created successfully', 201);
  } catch (err) {
    next(err);
  }
}

export function bulkCreateProductsController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = bulkCreateProductsService(req.body.products, req.user!);
    sendSuccess(
      res,
      result,
      `Imported ${result.createdCount} product(s), skipped ${result.skippedCount}`,
      201
    );
  } catch (err) {
    next(err);
  }
}

export async function importExcelProductsController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await importProductsFromExcelBase64(req.body.base64, req.user!);
    sendSuccess(
      res,
      result,
      `Imported ${result.createdCount} product(s), skipped ${result.skippedCount}`,
      201
    );
  } catch (err) {
    next(err);
  }
}

export function updateProductController(req: Request, res: Response, next: NextFunction) {
  try {
    const product = updateProductService(String(req.params.id), req.body, req.user!);
    sendSuccess(res, product, 'Product updated');
  } catch (err) {
    next(err);
  }
}

export function deleteProductController(req: Request, res: Response, next: NextFunction) {
  try {
    deleteProductService(String(req.params.id), req.user!);
    sendSuccess(res, null, 'Product deleted');
  } catch (err) {
    next(err);
  }
}
