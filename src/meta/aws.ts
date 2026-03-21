import type { MetaModel } from '../types';

// AWS service colour palette (light fills, service-colour strokes)
const C = {
  // Containers
  accountFill: '#fafafa',   accountStroke: '#232f3e',
  regionFill:  '#f0f4ff',   regionStroke:  '#485bb5',
  vpcFill:     '#f0fdf4',   vpcStroke:     '#0f766e',
  subnetPubFill: '#fffbeb', subnetPubStroke: '#b45309',
  subnetPrvFill: '#f5f3ff', subnetPrvStroke: '#6d28d9',
  sgFill:      '#fff1f2',   sgStroke:       '#be123c',
  asgFill:     '#fef9ee',   asgStroke:      '#92400e',
  // Compute
  ec2Fill:     '#fff7ed',   ec2Stroke:      '#ea580c',
  lambdaFill:  '#fff7ed',   lambdaStroke:   '#c2410c',
  ecsFill:     '#fff7ed',   ecsStroke:      '#9a3412',
  // Networking
  igwFill:     '#eef2ff',   igwStroke:      '#4f46e5',
  natFill:     '#eef2ff',   natStroke:      '#6366f1',
  albFill:     '#eef2ff',   albStroke:      '#3730a3',
  cfFill:      '#eef2ff',   cfStroke:       '#4338ca',
  r53Fill:     '#eef2ff',   r53Stroke:      '#312e81',
  apigwFill:   '#eef2ff',   apigwStroke:    '#4f46e5',
  // Storage
  s3Fill:      '#f0fdf4',   s3Stroke:       '#15803d',
  efsFill:     '#f0fdf4',   efsStroke:      '#166534',
  // Database
  rdsFill:     '#eff6ff',   rdsStroke:      '#1d4ed8',
  dynamoFill:  '#eff6ff',   dynamoStroke:   '#1e40af',
  cacheFill:   '#eff6ff',   cacheStroke:    '#2563eb',
  // Messaging
  sqsFill:     '#fdf4ff',   sqsStroke:      '#a21caf',
  snsFill:     '#fdf4ff',   snsStroke:      '#86198f',
  ebFill:      '#fdf4ff',   ebStroke:       '#6b21a8',
  kinesFill:   '#fdf4ff',   kinesStroke:    '#7e22ce',
  // Security & Mgmt
  iamFill:     '#fff1f2',   iamStroke:      '#9f1239',
  cwFill:      '#f8fafc',   cwStroke:       '#475569',
};

// ── Node-type groups used for edge rules ──────────────────────────────────
// Compute: services that execute code
const COMPUTE = ['EC2Instance','LambdaFunction','ECSService'];
// Storage: stateful data stores
const STORAGE = ['S3Bucket','EFS','RDSInstance','DynamoDBTable','ElastiCache'];
// Messaging: async messaging & event buses
const MESSAGING = ['SQSQueue','SNSTopic','EventBridge','KinesisStream'];

export const awsMeta: MetaModel = {
  info: {
    name: 'AWS Infrastructure',
    version: '1.1',
    description: 'AWS CloudFormation resource types: compute, network, storage, database, messaging, security.',
  },

  nodeTypes: {
    // ── Containers ────────────────────────────────────────────────────────
    AWSAccount: {
      label: 'AWS Account',
      description: 'Top-level AWS account boundary.',
      style: { shape: 'container', icon: '☁', fill: C.accountFill, stroke: C.accountStroke, textColor: '#111827', strokeWidth: 1, strokeDash: '8,4', cornerRadius: 10, fontWeight: '700', fontSize: 13, headerHeight: 28 },
      // An account can only hold regions
      behavior: { isContainer: true, canContain: ['Region'], resizable: true, defaultW: 1100, defaultH: 760, minW: 400, minH: 200 },
    },
    Region: {
      label: 'AWS Region',
      description: 'An AWS geographic region (e.g. us-east-1).',
      style: { shape: 'container', icon: '🌍', fill: C.regionFill, stroke: C.regionStroke, textColor: '#1e3a8a', strokeWidth: 1, strokeDash: '7,3', cornerRadius: 8, fontWeight: '700', fontSize: 12, headerHeight: 26 },
      // Regional resources that exist outside a VPC + VPC itself
      behavior: { isContainer: true, canContain: [
        'VPC',
        // Fully managed regional services (no VPC placement required)
        'CloudFront', 'Route53', 'APIGateway',
        'S3Bucket', 'EFS',
        'DynamoDBTable',
        'SQSQueue', 'SNSTopic', 'EventBridge', 'KinesisStream',
        'LambdaFunction',   // non-VPC Lambda
        'IAMRole', 'CloudWatch',
      ], resizable: true, defaultW: 900, defaultH: 650, minW: 300, minH: 160 },
    },
    VPC: {
      label: 'VPC',
      description: 'AWS Virtual Private Cloud — network boundary for EC2, RDS, Lambda-in-VPC, etc.',
      style: { shape: 'container', icon: '⬡', fill: C.vpcFill, stroke: C.vpcStroke, textColor: '#134e4a', strokeWidth: 1, strokeDash: '6,3', cornerRadius: 8, fontWeight: '600', fontSize: 12, headerHeight: 24 },
      // VPC-level resources: subnets, SGs, and gateway attachments
      // NATGateway is NOT here — it resides inside a public Subnet
      behavior: { isContainer: true, canContain: [
        'Subnet', 'SecurityGroup', 'InternetGateway', 'LoadBalancer',
      ], resizable: true, defaultW: 700, defaultH: 540, minW: 240, minH: 140 },
    },
    Subnet: {
      label: 'Subnet',
      description: 'A public or private subnet within a VPC (tied to one Availability Zone).',
      style: { shape: 'container', icon: '▦', fill: C.subnetPrvFill, stroke: C.subnetPrvStroke, textColor: '#4c1d95', strokeWidth: 1, strokeDash: '5,3', cornerRadius: 6, fontWeight: '600', fontSize: 11, headerHeight: 22 },
      // Resources that are placed inside subnets
      behavior: { isContainer: true, canContain: [
        'EC2Instance', 'LambdaFunction', 'ECSService',
        'RDSInstance', 'ElastiCache',
        'LoadBalancer',   // ALB/NLB are deployed per-AZ into subnets
        'NATGateway',     // NAT GW must be in a public subnet
        'AutoScalingGroup',
      ], resizable: true, defaultW: 340, defaultH: 180, minW: 160, minH: 100 },
    },
    SecurityGroup: {
      label: 'Security Group',
      description: 'Stateful firewall — controls inbound/outbound traffic for attached resources.',
      style: { shape: 'container', icon: '🛡', fill: C.sgFill, stroke: C.sgStroke, textColor: '#881337', strokeWidth: 1, strokeDash: '4,3', cornerRadius: 6, fontWeight: '600', fontSize: 11, headerHeight: 22 },
      // Any VPC resource that can have an ENI (network interface) attached
      behavior: { isContainer: true, canContain: [
        'EC2Instance', 'LambdaFunction', 'ECSService',
        'RDSInstance', 'ElastiCache', 'LoadBalancer',
      ], resizable: true, defaultW: 240, defaultH: 160, minW: 140, minH: 90 },
    },
    AutoScalingGroup: {
      label: 'Auto Scaling Group',
      description: 'Manages a fleet of identically-configured EC2 instances across subnets.',
      style: { shape: 'container', icon: '↕', fill: C.asgFill, stroke: C.asgStroke, textColor: '#78350f', strokeWidth: 1, strokeDash: '5,3', cornerRadius: 6, fontWeight: '600', fontSize: 11, headerHeight: 22 },
      behavior: { isContainer: true, canContain: ['EC2Instance'], resizable: true, defaultW: 280, defaultH: 160, minW: 160, minH: 100 },
    },

    // ── Compute ───────────────────────────────────────────────────────────
    EC2Instance: {
      label: 'EC2 Instance',
      description: 'Amazon EC2 virtual machine. Must be placed in a Subnet.',
      style: { shape: 'rect', icon: '🖥', fill: C.ec2Fill, stroke: C.ec2Stroke, textColor: '#7c2d12', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
    LambdaFunction: {
      label: 'Lambda Function',
      description: 'Serverless function. Can be in a Subnet (VPC Lambda) or in a Region (public Lambda).',
      style: { shape: 'rect', icon: 'λ', fill: C.lambdaFill, stroke: C.lambdaStroke, textColor: '#7c2d12', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 140, defaultH: 52, minW: 90, minH: 40 },
    },
    ECSService: {
      label: 'ECS / Fargate',
      description: 'Amazon ECS service or Fargate task. Must be placed in a Subnet.',
      style: { shape: 'rect', icon: '📦', fill: C.ecsFill, stroke: C.ecsStroke, textColor: '#431407', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },

    // ── Networking ────────────────────────────────────────────────────────
    InternetGateway: {
      label: 'Internet Gateway',
      description: 'Attached to a VPC to allow inbound/outbound internet traffic.',
      style: { shape: 'rect', icon: '🌐', fill: C.igwFill, stroke: C.igwStroke, textColor: '#312e81', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
    NATGateway: {
      label: 'NAT Gateway',
      description: 'Allows private-subnet resources to reach the internet. Must be in a public Subnet.',
      style: { shape: 'rect', icon: '⇆', fill: C.natFill, stroke: C.natStroke, textColor: '#3730a3', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    LoadBalancer: {
      label: 'Load Balancer',
      description: 'ALB / NLB. Distributes traffic across targets. Spans subnets within a VPC.',
      style: { shape: 'rect', icon: '⚖', fill: C.albFill, stroke: C.albStroke, textColor: '#1e1b4b', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 140, defaultH: 52, minW: 100, minH: 40 },
    },
    CloudFront: {
      label: 'CloudFront',
      description: 'Global CDN distribution. Regional resource, no VPC placement.',
      style: { shape: 'rect', icon: '🚀', fill: C.cfFill, stroke: C.cfStroke, textColor: '#1e1b4b', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
    Route53: {
      label: 'Route 53',
      description: 'Managed DNS. Routes user requests to CloudFront, ALB, API Gateway, etc.',
      style: { shape: 'circle', icon: '⬡', fill: C.r53Fill, stroke: C.r53Stroke, textColor: '#1e1b4b', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 10 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 72, defaultH: 72, minW: 56, minH: 56 },
    },
    APIGateway: {
      label: 'API Gateway',
      description: 'Managed REST/HTTP/WebSocket API. Regional, no VPC placement required.',
      style: { shape: 'rect', icon: '⬡', fill: C.apigwFill, stroke: C.apigwStroke, textColor: '#312e81', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },

    // ── Storage ───────────────────────────────────────────────────────────
    S3Bucket: {
      label: 'S3 Bucket',
      description: 'Object storage. Regional, accessed over HTTPS — no VPC placement.',
      style: { shape: 'rect', icon: '🪣', fill: C.s3Fill, stroke: C.s3Stroke, textColor: '#14532d', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    EFS: {
      label: 'EFS',
      description: 'Elastic File System. Regional, mount targets placed in subnets.',
      style: { shape: 'rect', icon: '📁', fill: C.efsFill, stroke: C.efsStroke, textColor: '#14532d', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 110, defaultH: 52, minW: 80, minH: 40 },
    },

    // ── Database ──────────────────────────────────────────────────────────
    RDSInstance: {
      label: 'RDS Instance',
      description: 'Relational database. Must be in a Subnet (DB subnet group).',
      style: { shape: 'cylinder', icon: '🗄', fill: C.rdsFill, stroke: C.rdsStroke, textColor: '#1e3a8a', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 110, defaultH: 72, minW: 80, minH: 56 },
    },
    DynamoDBTable: {
      label: 'DynamoDB',
      description: 'Serverless NoSQL table. Regional, no VPC placement required.',
      style: { shape: 'cylinder', icon: '⚡', fill: C.dynamoFill, stroke: C.dynamoStroke, textColor: '#1e3a8a', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 110, defaultH: 68, minW: 80, minH: 52 },
    },
    ElastiCache: {
      label: 'ElastiCache',
      description: 'In-memory cache (Redis/Memcached). Must be in a Subnet (cache subnet group).',
      style: { shape: 'cylinder', icon: '⚡', fill: C.cacheFill, stroke: C.cacheStroke, textColor: '#1d4ed8', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 0, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: false, defaultW: 110, defaultH: 68, minW: 80, minH: 52 },
    },

    // ── Messaging ─────────────────────────────────────────────────────────
    SQSQueue: {
      label: 'SQS Queue',
      description: 'Message queue. Regional, no VPC placement required.',
      style: { shape: 'rect', icon: '📨', fill: C.sqsFill, stroke: C.sqsStroke, textColor: '#701a75', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    SNSTopic: {
      label: 'SNS Topic',
      description: 'Pub/sub notification. Regional, no VPC placement required.',
      style: { shape: 'rect', icon: '🔔', fill: C.snsFill, stroke: C.snsStroke, textColor: '#701a75', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    EventBridge: {
      label: 'EventBridge',
      description: 'Serverless event bus. Regional, routes events between producers and consumers.',
      style: { shape: 'rect', icon: '⚡', fill: C.ebFill, stroke: C.ebStroke, textColor: '#581c87', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
    KinesisStream: {
      label: 'Kinesis Stream',
      description: 'Real-time data streaming. Regional, no VPC placement required.',
      style: { shape: 'rect', icon: '〰', fill: C.kinesFill, stroke: C.kinesStroke, textColor: '#581c87', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },

    // ── Security & Management ─────────────────────────────────────────────
    IAMRole: {
      label: 'IAM Role',
      description: 'Access-control role assumed by compute resources to call other AWS services.',
      style: { shape: 'rect', icon: '🔑', fill: C.iamFill, stroke: C.iamStroke, textColor: '#881337', strokeWidth: 1.5, strokeDash: '4,2', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 120, defaultH: 52, minW: 90, minH: 40 },
    },
    CloudWatch: {
      label: 'CloudWatch',
      description: 'Monitoring & observability. Receives metrics/logs, emits alarms.',
      style: { shape: 'rect', icon: '📊', fill: C.cwFill, stroke: C.cwStroke, textColor: '#334155', strokeWidth: 1.5, strokeDash: 'none', cornerRadius: 6, fontWeight: '600', fontSize: 11 },
      behavior: { isContainer: false, canContain: [], resizable: true, defaultW: 130, defaultH: 52, minW: 90, minH: 40 },
    },
  },

  linkTypes: {
    // ── Traffic ───────────────────────────────────────────────────────────
    // HTTP/HTTPS/TCP network request flow between services.
    // From: anything that initiates a network request (compute, edge services)
    // To:   anything that accepts network connections (compute, databases, edges)
    Traffic: {
      label: 'Traffic',
      description: 'HTTP/HTTPS/TCP request flow between resources.',
      style: { stroke: '#1d4ed8', strokeWidth: 1.5, strokeDash: 'none', markerEnd: 'filled', labelBg: '#eff6ff' },
      rules: {
        allowedFrom: [...COMPUTE, 'LoadBalancer', 'CloudFront', 'Route53', 'APIGateway', 'InternetGateway', 'NATGateway'],
        allowedTo:   [...COMPUTE, 'LoadBalancer', 'CloudFront', 'APIGateway', 'InternetGateway', 'S3Bucket', 'RDSInstance', 'ElastiCache'],
      },
    },

    // ── Triggers ──────────────────────────────────────────────────────────
    // Event-driven invocations: event source activates a compute target.
    // From: event producers (messaging services, compute publishing events, S3 events, DDB Streams, CW Alarms)
    // To:   event consumers (compute, messaging fan-out targets)
    Triggers: {
      label: 'Triggers',
      description: 'An event/schedule invokes or enqueues a target resource.',
      style: { stroke: '#c2410c', strokeWidth: 1.5, strokeDash: 'none', markerEnd: 'filled', labelBg: '#fff7ed' },
      rules: {
        allowedFrom: [...COMPUTE, ...MESSAGING, 'S3Bucket', 'DynamoDBTable', 'CloudWatch', 'APIGateway'],
        allowedTo:   [...COMPUTE, ...MESSAGING],
      },
    },

    // ── Stores ────────────────────────────────────────────────────────────
    // Compute reads from / writes to a storage or streaming service.
    // From: code-executing services (+ API GW for direct integrations, CloudFront for S3 origins)
    // To:   stateful data stores + streaming + observability
    Stores: {
      label: 'Stores / Reads',
      description: 'A compute resource reads from or writes to a data store.',
      style: { stroke: '#15803d', strokeWidth: 1.5, strokeDash: 'none', markerEnd: 'open', labelBg: '#f0fdf4' },
      rules: {
        allowedFrom: [...COMPUTE, 'APIGateway', 'CloudFront'],
        allowedTo:   [...STORAGE, 'KinesisStream', 'CloudWatch'],
      },
    },

    // ── Manages ───────────────────────────────────────────────────────────
    // An IAM Role grants permissions to a resource (attached execution role).
    // Only IAMRole can be the source; any resource that can assume/use a role is a target.
    Manages: {
      label: 'IAM Role →',
      description: 'An IAM role is attached to (grants permissions for) a resource.',
      style: { stroke: '#be123c', strokeWidth: 1.5, strokeDash: '5,3', markerEnd: 'open', labelBg: '#fff1f2' },
      rules: {
        allowedFrom: ['IAMRole'],
        allowedTo:   [...COMPUTE, ...STORAGE, ...MESSAGING, 'CloudFront', 'APIGateway', 'CloudWatch'],
      },
    },

    // ── Replicates ────────────────────────────────────────────────────────
    // Data replication between stores of the same family
    // (RDS Multi-AZ/read replicas, DynamoDB global tables, S3 CRR, ElastiCache replica groups).
    Replicates: {
      label: 'Replicates',
      description: 'Data replication between storage resources (same or different regions).',
      style: { stroke: '#7c3aed', strokeWidth: 1.5, strokeDash: '6,3', markerEnd: 'open', labelBg: '#f5f3ff' },
      rules: {
        allowedFrom: ['RDSInstance', 'DynamoDBTable', 'S3Bucket', 'ElastiCache'],
        allowedTo:   ['RDSInstance', 'DynamoDBTable', 'S3Bucket', 'ElastiCache'],
      },
    },
  },

  // Only AWSAccount or Region may sit at the canvas root.
  // All other resources must reside inside a proper container hierarchy.
  canvasRules: {
    rootCanContain: ['AWSAccount', 'Region'],
    gridSize: 8,
  },
};
