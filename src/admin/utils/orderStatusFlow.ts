import type { FulfillmentType, OrderStatus } from '../../types/admin';

export interface NextOrderAction {
  nextStatus: OrderStatus;
  label: string;
}

/**
 * Returns the single logical next operational step for an order based on its
 * current status and fulfillment type, or null if already terminal.
 */
export function getNextOrderAction(
  currentStatus: OrderStatus,
  fulfillmentType: FulfillmentType
): NextOrderAction | null {
  switch (currentStatus) {
    case 'pending':
      return { nextStatus: 'confirmed', label: 'Confirm' };
    case 'confirmed':
      return { nextStatus: 'preparing', label: 'Start Preparing' };
    case 'preparing':
      return { nextStatus: 'ready', label: 'Mark Ready' };
    case 'ready':
      if (fulfillmentType === 'delivery') {
        return { nextStatus: 'out_for_delivery', label: 'Dispatch' };
      }
      return {
        nextStatus: 'completed',
        label: fulfillmentType === 'pickup' ? 'Picked Up' : 'Complete',
      };
    case 'out_for_delivery':
      return { nextStatus: 'completed', label: 'Delivered' };
    default:
      return null;
  }
}

export function formatOrderStatusLabel(status: OrderStatus): string {
  switch (status) {
    case 'pending':
      return 'Pending';
    case 'confirmed':
      return 'Confirmed';
    case 'preparing':
      return 'Preparing';
    case 'ready':
      return 'Ready';
    case 'out_for_delivery':
      return 'Out for Delivery';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
  }
}
