import { DataTypes, Model, Sequelize } from 'sequelize';

export function defineLogModel(sequelize: Sequelize) {
 const Log = sequelize.define<Model<any>>(
  'Log',
  {
   id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    allowNull: false,
    primaryKey: true,
   },
   appName: DataTypes.STRING,
   type: DataTypes.STRING,
   method: DataTypes.STRING,
   url: DataTypes.STRING,
   statusCode: DataTypes.INTEGER,
   duration: DataTypes.FLOAT,
   timestamp: DataTypes.DATE,
   request: DataTypes.JSON,
   response: DataTypes.JSON,
   message: DataTypes.STRING,
   stack: DataTypes.TEXT,
  },
  {
   tableName: 'logs',
   timestamps: false,
  },
 );

 return Log;
}
