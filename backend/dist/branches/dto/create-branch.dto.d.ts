export declare class CreateBranchDto {
    name: string;
    isActive?: boolean;
    address?: string;
    googleMapsLocation?: {
        lat: number;
        lng: number;
    };
    openingTime?: string;
    closingTime?: string;
    closingDay?: string;
}
