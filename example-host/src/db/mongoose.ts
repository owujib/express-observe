import mongoose from 'mongoose';

export async function connectMongoose(uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27019/observability_demo') {
 await mongoose.connect(uri);
 return mongoose;
}
