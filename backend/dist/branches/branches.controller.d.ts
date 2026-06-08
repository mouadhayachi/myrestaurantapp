import { BranchesService } from './branches.service';
import { CreateBranchDto } from './dto/create-branch.dto';
import { UpdateBranchDto } from './dto/update-branch.dto';
import { TablesService } from '../tables/tables.service';
export declare class BranchesController {
    private readonly branchesService;
    private readonly tablesService;
    constructor(branchesService: BranchesService, tablesService: TablesService);
    create(createBranchDto: CreateBranchDto): Promise<import("mongoose").Document<unknown, {}, import("./schemas/branch.schema").Branch, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/branch.schema").Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }>;
    createBulk(createBranchDtos: CreateBranchDto[]): Promise<(Omit<import("mongoose").Document<unknown, {}, import("./schemas/branch.schema").Branch, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/branch.schema").Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }, keyof CreateBranchDto> & Omit<CreateBranchDto, "_id">)[]>;
    findAll(): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/branch.schema").Branch, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/branch.schema").Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
    findOne(id: string): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/branch.schema").Branch, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/branch.schema").Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    update(id: string, updateBranchDto: UpdateBranchDto): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/branch.schema").Branch, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/branch.schema").Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    remove(id: string): Promise<(import("mongoose").Document<unknown, {}, import("./schemas/branch.schema").Branch, {}, import("mongoose").DefaultSchemaOptions> & import("./schemas/branch.schema").Branch & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    }) | null>;
    getTablesByBranch(id: string): Promise<(import("mongoose").Document<unknown, {}, import("../tables/schemas/table.schema").Table, {}, import("mongoose").DefaultSchemaOptions> & import("../tables/schemas/table.schema").Table & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    } & {
        id: string;
    })[]>;
}
