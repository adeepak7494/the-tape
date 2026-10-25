import { Controller, Get, Header, NotFoundException, Param, Post, Query, Req, Res, UseGuards, Body } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService, type AuthUser } from './auth/auth.service';
import { WriterGuard } from './auth/writer.guard';
import { ChartDto, CsvChartDto, ImportDto, LoginDto, NewsletterDto, SavePostDto, TrialDto } from './http';
import { EditorService } from './editor/editor.service';
import { PostsService } from './posts/posts.service';
import { SubscribeService } from './subscribe/subscribe.service';
import { DatabaseService } from './db/database.service';

@Controller()
export class AppController {
  constructor(
    private readonly posts: PostsService,
    private readonly auth: AuthService,
    private readonly subscribe: SubscribeService,
    private readonly editor: EditorService,
    private readonly db: DatabaseService,
  ) {}

  @Get('health')
  health() {
    return { ok: true };
  }

  @Get('series')
  series() {
    return this.db.query(`SELECT slug, name, blurb, cadence, sort FROM series ORDER BY sort, name`);
  }

  @Get('series/:slug')
  async seriesOne(@Param('slug') slug: string) {
    const rows = await this.db.query(`SELECT slug, name, blurb, cadence, sort FROM series WHERE slug = $1`, [slug]);
    if (!rows[0]) throw new NotFoundException('Series not found');
    return rows[0];
  }

  @Get('tags')
  tags() {
    return this.db.query(`SELECT slug, label FROM tags ORDER BY label`);
  }

  @Get('tags/:slug')
  async tagOne(@Param('slug') slug: string) {
    const rows = await this.db.query(`SELECT slug, label FROM tags WHERE slug = $1`, [slug]);
    if (!rows[0]) throw new NotFoundException('Topic not found');
    return rows[0];
  }

  @Get('authors')
  authors() {
    return this.db.query(`SELECT slug, name, bio, photo, role FROM authors ORDER BY name`);
  }

  @Get('posts')
  listPosts(@Query('series') series?: string, @Query('tag') tag?: string, @Query('q') q?: string) {
    return this.posts.listPublic({ series, tag, q });
  }

  @Get('posts/:slug')
  @Header('Cache-Control', 'private, no-store')
  @Header('Vary', 'Authorization')
  async post(@Param('slug') slug: string, @Req() req: Request) {
    const user = this.auth.userFromHeader(req.headers.authorization);
    const entitled = user?.role === 'subscriber' ? await this.auth.entitled(user.id) : false;
    return this.posts.getPublic(slug, entitled);
  }

  @Post('subscribe')
  newsletter(@Body() body: NewsletterDto) {
    return this.subscribe.newsletter(body.email, body.source);
  }

  @Post('trial')
  trial(@Body() body: TrialDto) {
    return this.subscribe.startTrial(body.email, body.password, body.source);
  }

  @Post('login')
  login(@Body() body: LoginDto) {
    return this.subscribe.login(body.email, body.password);
  }

  @Get('me')
  async me(@Req() req: Request) {
    const user = this.auth.userFromHeader(req.headers.authorization);
    if (!user || user.role !== 'subscriber') return { email: null, entitled: false };
    return { email: user.email, entitled: await this.auth.entitled(user.id) };
  }

  @Post('editor/login')
  writerLogin(@Body() body: LoginDto) {
    return this.auth.loginWriter(body.email, body.password);
  }

  @Get('editor/me')
  @UseGuards(WriterGuard)
  writerMe(@Req() req: Request & { user?: AuthUser }) {
    return { email: req.user?.email };
  }

  @Get('editor/posts')
  @UseGuards(WriterGuard)
  editorPosts() {
    return this.editor.list();
  }

  @Get('editor/posts/:slug/export')
  @UseGuards(WriterGuard)
  async exportPost(@Param('slug') slug: string, @Res() res: Response) {
    const file = await this.editor.exportMarkdown(slug);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.send(file.markdown);
  }

  @Get('editor/posts/:slug')
  @UseGuards(WriterGuard)
  editorPost(@Param('slug') slug: string) {
    return this.editor.get(slug);
  }

  @Post('editor/posts')
  @UseGuards(WriterGuard)
  createPost(@Body() body: SavePostDto) {
    return this.editor.save(null, body);
  }

  @Post('editor/posts/:slug')
  @UseGuards(WriterGuard)
  updatePost(@Param('slug') slug: string, @Body() body: SavePostDto) {
    return this.editor.save(slug, body);
  }

  @Post('editor/import')
  @UseGuards(WriterGuard)
  importPost(@Body() body: ImportDto) {
    return this.editor.importMarkdown(body.markdown);
  }

  @Get('editor/charts')
  @UseGuards(WriterGuard)
  charts() {
    return this.editor.charts();
  }

  @Post('editor/charts')
  @UseGuards(WriterGuard)
  saveChart(@Body() body: ChartDto) {
    return this.editor.saveChart(body);
  }

  @Post('editor/charts/csv')
  @UseGuards(WriterGuard)
  chartCsv(@Body() body: CsvChartDto) {
    return this.editor.chartFromCsv(body);
  }
}
