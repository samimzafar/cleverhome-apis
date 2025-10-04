// mappers/address.mapper.ts
import { AddressEntity } from "../../../../user/domain/entities/address.entity";
import { AddressResponseDto } from "../dtos/user-selected-system.dto";

export class AddressMapper {
  static toDto(address: AddressEntity): AddressResponseDto {
    return {
      id: address.id ?? '',
      label: address.label,
      street: address.street,
      unit: address.unit ?? undefined,
      city: address.city,
      postalCode: address.postalCode,
      province: address.province,
      latitude: address.latitude ?? undefined,
      longitude: address.longitude ?? undefined,
    };
  }
}