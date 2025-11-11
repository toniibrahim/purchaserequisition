import { Request, Response } from 'express';
import budgetService from '../services/budget.service';
import logger from '../utils/logger';
import { BudgetCreateInput, BudgetCheckRequest } from '../models/budget.model';

export class BudgetController {
    // Check budget availability
    static async checkBudget(req: Request, res: Response): Promise<void> {
        try {
            const request: BudgetCheckRequest = req.body;

            const result = await budgetService.checkBudget(request);

            res.json({
                success: true,
                data: result
            });
        } catch (error: any) {
            logger.error('Error checking budget:', error);
            res.status(500).json({
                success: false,
                message: error.message || 'Error checking budget'
            });
        }
    }

    // Create budget
    static async create(req: Request, res: Response): Promise<void> {
        try {
            const userId = (req as any).user.username;
            const budgetData: BudgetCreateInput = {
                ...req.body,
                createdby: userId
            };

            const result = await budgetService.createBudget(budgetData);

            logger.info('Budget created successfully', { budgetId: result.budgetid });

            res.status(201).json({
                success: true,
                message: 'Budget created successfully',
                data: result
            });
        } catch (error: any) {
            logger.error('Error creating budget:', error);
            res.status(500).json({
                success: false,
                message: 'Error creating budget'
            });
        }
    }

    // Get budget utilization
    static async getUtilization(req: Request, res: Response): Promise<void> {
        try {
            const { allocationType, allocationCode, fiscalYear } = req.query;

            const result = await budgetService.getBudgetUtilization(
                allocationType as string,
                allocationCode as string,
                fiscalYear ? parseInt(fiscalYear as string) : undefined
            );

            res.json({
                success: true,
                data: result
            });
        } catch (error: any) {
            logger.error('Error getting budget utilization:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting budget utilization'
            });
        }
    }

    // Get budgets by allocation
    static async getByAllocation(req: Request, res: Response): Promise<void> {
        try {
            const { allocationType, allocationCode } = req.params;
            const { fiscalYear } = req.query;

            const result = await budgetService.getBudgetsByAllocation(
                allocationType,
                allocationCode,
                fiscalYear ? parseInt(fiscalYear as string) : undefined
            );

            res.json({
                success: true,
                data: result
            });
        } catch (error: any) {
            logger.error('Error getting budgets:', error);
            res.status(500).json({
                success: false,
                message: 'Error getting budgets'
            });
        }
    }
}

export default BudgetController;
