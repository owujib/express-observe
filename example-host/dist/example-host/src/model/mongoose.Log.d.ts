import mongoose from 'mongoose';
export declare const Log: mongoose.Model<{
    timestamp: NativeDate;
    request?: any;
    appName?: string;
    type?: string;
    method?: string;
    url?: string;
    statusCode?: number;
    duration?: number;
    response?: any;
    message?: string;
    stack?: string;
}, {}, {}, {}, mongoose.Document<unknown, {}, {
    timestamp: NativeDate;
    request?: any;
    appName?: string;
    type?: string;
    method?: string;
    url?: string;
    statusCode?: number;
    duration?: number;
    response?: any;
    message?: string;
    stack?: string;
}, {}, {
    strict: false;
}> & {
    timestamp: NativeDate;
    request?: any;
    appName?: string;
    type?: string;
    method?: string;
    url?: string;
    statusCode?: number;
    duration?: number;
    response?: any;
    message?: string;
    stack?: string;
} & {
    _id: mongoose.Types.ObjectId;
} & {
    __v: number;
}, mongoose.Schema<any, mongoose.Model<any, any, any, any, any, any>, {}, {}, {}, {}, {
    strict: false;
}, {
    timestamp: NativeDate;
    request?: any;
    appName?: string;
    type?: string;
    method?: string;
    url?: string;
    statusCode?: number;
    duration?: number;
    response?: any;
    message?: string;
    stack?: string;
}, mongoose.Document<unknown, {}, mongoose.FlatRecord<{
    timestamp: NativeDate;
    request?: any;
    appName?: string;
    type?: string;
    method?: string;
    url?: string;
    statusCode?: number;
    duration?: number;
    response?: any;
    message?: string;
    stack?: string;
}>, {}, mongoose.ResolveSchemaOptions<{
    strict: false;
}>> & mongoose.FlatRecord<{
    timestamp: NativeDate;
    request?: any;
    appName?: string;
    type?: string;
    method?: string;
    url?: string;
    statusCode?: number;
    duration?: number;
    response?: any;
    message?: string;
    stack?: string;
}> & {
    _id: mongoose.Types.ObjectId;
} & {
    __v: number;
}>>;
