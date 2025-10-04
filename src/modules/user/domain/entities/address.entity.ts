// src/modules/user/domain/entities/address.entity.ts
interface AddressProps {
  id?: string;
  userId: string;
  label: string;
  address_lookup?: string | null;
  street: string;
  unit?: string | null;
  city: string;
  postalCode: string;
  province: string;
  latitude?: string | null;
  longitude?: string | null;
}

export class AddressEntity {
  id?: string;
  userId: string;
  label: string;
  address_lookup?: string | null;
  street: string;
  unit?: string | null;
  city: string;
  postalCode: string;
  province: string;
  latitude?: string | null;
  longitude?: string | null;

  constructor(props: AddressProps) {
    this.id = props.id;
    this.userId = props.userId;
    this.label = props.label;
    this.address_lookup = props.address_lookup ?? null;
    this.street = props.street;
    this.unit = props.unit;
    this.city = props.city;
    this.postalCode = props.postalCode;
    this.province = props.province;
    this.latitude = props.latitude;
    this.longitude = props.longitude;
  }
}