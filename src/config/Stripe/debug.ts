// Emergency debugging and fix for missing subscription periods

import { stripe } from "./stripe";
import Stripe from "stripe";

// ✅ STEP 1: Enhanced debugging function to inspect raw Stripe data
export async function debugStripeSubscription(subscriptionId: string): Promise<void> {
  try {
    console.log('🔍 === STRIPE SUBSCRIPTION DEBUG START ===');
    
    // Get raw subscription data
    const rawSub = await stripe.subscriptions.retrieve(subscriptionId);
    
    console.log('📋 Raw Stripe subscription properties:');
    console.log('- ID:', rawSub.id);
    console.log('- Status:', rawSub.status);
    console.log('- Created:', rawSub.created, new Date(rawSub.created * 1000).toISOString());
    
    // Check for period properties in different ways
    console.log('\n🔍 Period property inspection:');
    console.log('- current_period_start (direct):', (rawSub as any).current_period_start);
    console.log('- current_period_end (direct):', (rawSub as any).current_period_end);
    console.log('- Properties containing "period":', Object.keys(rawSub).filter(k => k.includes('period')));
    
    // Check all properties on the subscription
    console.log('\n📝 All subscription properties:');
    Object.keys(rawSub).forEach(key => {
      const value = (rawSub as any)[key];
      if (typeof value === 'number' && value > 1000000000) { // Likely a timestamp
        console.log(`- ${key}:`, value, '→', new Date(value * 1000).toISOString());
      } else if (typeof value !== 'object') {
        console.log(`- ${key}:`, value);
      }
    });

    // Check subscription items for period info
    console.log('\n📦 Subscription items:');
    rawSub.items.data.forEach((item, index) => {
      console.log(`Item ${index}:`, {
        id: item.id,
        priceId: item.price.id,
        quantity: item.quantity,
        created: item.created
      });
    });

    // Try alternative retrieval methods
    console.log('\n🔄 Alternative retrieval methods:');
    
    // Method 1: With specific expansions
    const expandedSub = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ['latest_invoice', 'customer', 'schedule']
    });
    console.log('- With expansions - current_period_start:', (expandedSub as any).current_period_start);
    console.log('- With expansions - current_period_end:', (expandedSub as any).current_period_end);
    
    // Method 2: Check latest invoice for period info
    if (expandedSub.latest_invoice && typeof expandedSub.latest_invoice !== 'string') {
      const invoice = expandedSub.latest_invoice as Stripe.Invoice;
      console.log('- Latest invoice period_start:', invoice.period_start, invoice.period_start ? new Date(invoice.period_start * 1000).toISOString() : 'N/A');
      console.log('- Latest invoice period_end:', invoice.period_end, invoice.period_end ? new Date(invoice.period_end * 1000).toISOString() : 'N/A');
    }

    // Method 3: List recent invoices to find period info
    const invoices = await stripe.invoices.list({
      subscription: subscriptionId,
      limit: 3
    });
    
    console.log('\n📄 Recent invoices period info:');
    invoices.data.forEach((invoice, index) => {
      console.log(`Invoice ${index}:`, {
        id: invoice.id,
        status: invoice.status,
        period_start: invoice.period_start ? new Date(invoice.period_start * 1000).toISOString() : 'N/A',
        period_end: invoice.period_end ? new Date(invoice.period_end * 1000).toISOString() : 'N/A',
        amount: invoice.amount_paid / 100
      });
    });

    console.log('🔍 === STRIPE SUBSCRIPTION DEBUG END ===\n');
    
  } catch (error) {
    console.error('❌ Debug error:', error);
  }
}

// ✅ STEP 2: Enhanced period extraction that uses multiple sources
export async function extractSubscriptionPeriodsRobust(subscriptionId: string): Promise<{
  currentPeriodStart: number;
  currentPeriodEnd: number;
  source: string;
  success: boolean;
}> {
  try {
    console.log('🔍 Starting robust period extraction for:', subscriptionId);

    // Strategy 1: Direct subscription properties
    const directSub = await stripe.subscriptions.retrieve(subscriptionId);
    const directStart = (directSub as any).current_period_start;
    const directEnd = (directSub as any).current_period_end;
    
    if (directStart && directEnd && directStart > 0 && directEnd > 0) {
      console.log('✅ Found periods in direct subscription properties');
      return {
        currentPeriodStart: directStart,
        currentPeriodEnd: directEnd,
        source: 'direct_subscription',
        success: true
      };
    }

    // Strategy 2: Latest invoice periods
    const expandedSub = await stripe.subscriptions.retrieve(subscriptionId, {
      expand: ['latest_invoice']
    });
    
    if (expandedSub.latest_invoice && typeof expandedSub.latest_invoice !== 'string') {
      const invoice = expandedSub.latest_invoice as Stripe.Invoice;
      if (invoice.period_start && invoice.period_end) {
        console.log('✅ Found periods in latest invoice');
        return {
          currentPeriodStart: invoice.period_start,
          currentPeriodEnd: invoice.period_end,
          source: 'latest_invoice',
          success: true
        };
      }
    }

    // Strategy 3: Most recent paid invoice
    const invoices = await stripe.invoices.list({
      subscription: subscriptionId,
      status: 'paid',
      limit: 1
    });

    if (invoices.data.length > 0 && invoices.data[0].period_start && invoices.data[0].period_end) {
      console.log('✅ Found periods in recent paid invoice');
      return {
        currentPeriodStart: invoices.data[0].period_start,
        currentPeriodEnd: invoices.data[0].period_end,
        source: 'recent_paid_invoice',
        success: true
      };
    }

    // Strategy 4: Calculate from subscription creation and billing cycle
    const price = await stripe.prices.retrieve(directSub.items.data[0].price.id);
    const interval = price.recurring?.interval;
    const intervalCount = price.recurring?.interval_count || 1;

    if (interval && directSub.created) {
      console.log('🔄 Calculating periods from subscription creation date');
      
      // Calculate current period based on creation date and billing cycle
      const createdDate = new Date(directSub.created * 1000);
      const now = new Date();
      
      let periodStart: Date;
      let periodEnd: Date;

      if (interval === 'month') {
        // Find current monthly period
        const monthsSinceCreation = Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44 * intervalCount));
        periodStart = new Date(createdDate);
        periodStart.setMonth(periodStart.getMonth() + monthsSinceCreation * intervalCount);
        periodEnd = new Date(periodStart);
        periodEnd.setMonth(periodEnd.getMonth() + intervalCount);
      } else if (interval === 'year') {
        // Find current yearly period
        const yearsSinceCreation = Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25 * intervalCount));
        periodStart = new Date(createdDate);
        periodStart.setFullYear(periodStart.getFullYear() + yearsSinceCreation * intervalCount);
        periodEnd = new Date(periodStart);
        periodEnd.setFullYear(periodEnd.getFullYear() + intervalCount);
      } else {
        throw new Error('Unsupported billing interval');
      }

      console.log('✅ Calculated periods from billing cycle');
      return {
        currentPeriodStart: Math.floor(periodStart.getTime() / 1000),
        currentPeriodEnd: Math.floor(periodEnd.getTime() / 1000),
        source: 'calculated_from_billing_cycle',
        success: true
      };
    }

    console.log('❌ All strategies failed to extract periods');
    return {
      currentPeriodStart: 0,
      currentPeriodEnd: 0,
      source: 'failed',
      success: false
    };

  } catch (error) {
    console.error('❌ Error in robust period extraction:', error);
    return {
      currentPeriodStart: 0,
      currentPeriodEnd: 0,
      source: 'error',
      success: false
    };
  }
}

// ✅ STEP 3: Updated StripeService updateSubscriptionPlan method
export async function updateSubscriptionPlanRobust(options: {
  subscriptionId: string;
  newPriceId: string;
  prorationBehavior?: Stripe.SubscriptionUpdateParams.ProrationBehavior;
}): Promise<Stripe.Subscription & { 
  _periods?: { 
    currentPeriodStart: number; 
    currentPeriodEnd: number; 
    source: string; 
  } 
}> {
  try {
    console.log('🔄 Starting ROBUST subscription plan update:', options);

    // First, debug the current subscription
    await debugStripeSubscription(options.subscriptionId);

    // Get robust period information BEFORE update
    const beforePeriods = await extractSubscriptionPeriodsRobust(options.subscriptionId);
    console.log('📊 Periods before update:', beforePeriods);

    // Get current subscription
    const currentSubscription = await stripe.subscriptions.retrieve(options.subscriptionId);
    const currentPriceId = currentSubscription.items.data[0]?.price.id;

    // Early return if same price
    if (currentPriceId === options.newPriceId) {
      console.log('⚠️ Same price detected, returning current subscription');
      const subscription = currentSubscription as any;
      subscription._periods = beforePeriods;
      return subscription;
    }

    // Update subscription
    const updatedSubscription = await stripe.subscriptions.update(options.subscriptionId, {
      items: [{
        id: currentSubscription.items.data[0].id,
        price: options.newPriceId,
      }],
      proration_behavior: options.prorationBehavior || "create_prorations"
    });

    // Get robust period information AFTER update
    const afterPeriods = await extractSubscriptionPeriodsRobust(options.subscriptionId);
    console.log('📊 Periods after update:', afterPeriods);

    // Use the best available period information
    const finalPeriods = afterPeriods.success ? afterPeriods : beforePeriods;

    console.log('✅ Subscription plan updated with robust periods:', {
      id: updatedSubscription.id,
      status: updatedSubscription.status,
      oldPriceId: currentPriceId,
      newPriceId: options.newPriceId,
      periodsSource: finalPeriods.source,
      periodsSuccess: finalPeriods.success,
      currentPeriodStart: finalPeriods.success ? new Date(finalPeriods.currentPeriodStart * 1000).toISOString() : 'Failed',
      currentPeriodEnd: finalPeriods.success ? new Date(finalPeriods.currentPeriodEnd * 1000).toISOString() : 'Failed'
    });

    // Attach period information to the subscription
    const enhancedSubscription = updatedSubscription as any;
    enhancedSubscription._periods = finalPeriods;

    return enhancedSubscription;

  } catch (error) {
    console.error('❌ Error in robust subscription update:', error);
    throw error;
  }
}

// ✅ STEP 4: Test function you can call to debug your specific subscription
export async function debugSpecificSubscription() {
  const subscriptionId = 'sub_1RhEaeQqH3NW6ytECjAuoyne';
  
  console.log('🚀 === DEBUGGING SPECIFIC SUBSCRIPTION ===');
  await debugStripeSubscription(subscriptionId);
  
  console.log('\n🔍 === EXTRACTING PERIODS ROBUSTLY ===');
  const periods = await extractSubscriptionPeriodsRobust(subscriptionId);
  console.log('Final periods result:', periods);
  
  if (periods.success) {
    console.log('✅ SUCCESS! Current period:', {
      start: new Date(periods.currentPeriodStart * 1000).toISOString(),
      end: new Date(periods.currentPeriodEnd * 1000).toISOString(),
      source: periods.source
    });
  } else {
    console.log('❌ FAILED to extract periods from any source');
  }
}