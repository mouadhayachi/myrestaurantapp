import { Model } from 'mongoose';
import { Branch } from './schemas/branch.schema';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
export declare class BranchesService {
    private branchModel;
    constructor(branchModel: Model<Branch>);
    create(createBranchDto: CreateBranchDto): Promise<import("mongoose").Document<unknown, {}, Branch, {}, import("mongoose").DefaultSchemaOptions> & Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    createBulk(createBranchDtos: CreateBranchDto[]): Promise<(Omit<import("mongoose").Document<unknown, {}, Branch, {}, import("mongoose").DefaultSchemaOptions> & Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }, keyof CreateBranchDto> & Omit<CreateBranchDto, "_id">)[]>;
    findAll(): Promise<(import("mongoose").Document<unknown, {}, Branch, {}, import("mongoose").DefaultSchemaOptions> & Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    findOne(id: string): Promise<(import("mongoose").Document<unknown, {}, Branch, {}, import("mongoose").DefaultSchemaOptions> & Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    update(id: string, updateBranchDto: UpdateBranchDto): Promise<(import("mongoose").Document<unknown, {}, Branch, {}, import("mongoose").DefaultSchemaOptions> & Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    remove(id: string): Promise<(import("mongoose").Document<unknown, {}, Branch, {}, import("mongoose").DefaultSchemaOptions> & Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
}
