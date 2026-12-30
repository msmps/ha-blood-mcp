# Both binaries are built before distribution. Only the native one ships in the app.
FROM ubuntu:24.04 AS select
COPY server-* /artifacts/
RUN cp "/artifacts/server-$(uname -m)" /server && chmod 755 /server

FROM ubuntu:24.04
COPY --from=select /server /server
COPY panel.html /panel.html
COPY start.sh /start.sh
COPY LICENSE BLOOD-LICENSE.txt LICENSE.template THIRD-PARTY-NOTICES.md UNICODE-LICENSE.txt /usr/share/doc/ha-blood/
RUN chmod 755 /start.sh && chmod 644 /panel.html
ENTRYPOINT ["/start.sh"]
