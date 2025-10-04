export class User {
  constructor(
    public readonly id: string,
    public email: string,
    public name?: string, // Keep for backward compatibility
    public firstName?: string,
    public lastName?: string,
    public profileImage?: string,
    public profileImageUrl?: string, // ✅ Added for backward compatibility
    public readonly createdAt?: Date,
    public password?: string,
    public isVerified: boolean = false,
    public isPasswordSet: boolean = false,
    public defaultAddressId?: string | null,
    public isActive: boolean = true,
    public isDeleted: boolean = false,
    public isBlocked: boolean = false,
    public defaultAddress?: any,
    public timezone?: string,
    public initialPlanChoice?: string,
    public initialPlanType?: string | null,
    public stripeCustomerId?: string,
    public currentPlan?: string,
    public planExpiresAt?: Date,
    public planType?: "monthly" | "yearly" | null // ✅ Now fully supported
  ) {}

  static create(data: {
    id: string;
    email: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    profileImage?: string;
    profileImageUrl?: string; // ✅ Added for backward compatibility
    createdAt?: Date;
    password?: string;
    isVerified?: boolean;
    isActive?: boolean;
    isDeleted?: boolean;
    isBlocked?: boolean;
    isPasswordSet?: boolean;
    defaultAddressId?: string;
    defaultAddress?: any;
    timezone?: string;
    initialPlanChoice?: string;
    initialPlanType?: string | null;
    stripeCustomerId?: string;
    currentPlan?: string;
    planExpiresAt?: Date;
    planType?: "monthly" | "yearly" | null; // ✅ Add this to fix the error
  }): User {
    return new User(
      data.id,
      data.email,
      data.name,
      data.firstName,
      data.lastName,
      data.profileImage,
      data.profileImageUrl ?? undefined, // ✅ Use undefined if not provided
      data.createdAt ?? new Date(),
      data.password,
      data.isVerified ?? false,
      data.isPasswordSet ?? false,
      data.defaultAddressId ?? undefined,
      data.defaultAddress,
      data.isActive ?? true,
      data.isDeleted ?? false,
      data.isBlocked ?? false,
      data.timezone,
      data.initialPlanChoice,
      data.initialPlanType ?? null,
      data.stripeCustomerId,
      data.currentPlan ?? undefined,
      data.planExpiresAt,
      data.planType ?? null // ✅ Pass it to constructor
    );
  }

  // ✅ Optional: helper method to check active subscription
  get hasActivePlan(): boolean {
    return (
      this.currentPlan !== "free" &&
      (!this.planExpiresAt || this.planExpiresAt > new Date())
    );
  }

  get isInGracePeriod(): boolean {
    return this.planExpiresAt ? this.planExpiresAt > new Date() : false;
  }
}
